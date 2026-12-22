// Two local audio graphs. No media request or audio context before a user gesture.
(() => {
  const $ = id => document.getElementById(id);
  let muted = false;
  // Unlock audio on a gesture, including after restoring a guest session.
  // Felt piano: soft hammer, paired strings and short room reflections.
  function feltPiano(ctx) {
    const rate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, Math.ceil(rate * 1.18), rate);
    const samples = buffer.getChannelData(0);
    const tau = 2 * Math.PI;
    for (const [pitch, offset, level] of [[261.63, 0, .043], [392, .016, .034], [659.25, .046, .016]]) {
      for (let i = Math.round(offset * rate); i < samples.length; i++) {
        const t = i / rate - offset;
        const phase = tau * pitch * t;
        const attack = (1 - Math.exp(-95 * t)) ** 2;
        const strings = .58 * Math.sin(phase) + .42 * Math.sin(phase * 1.0019);
        const harmonics = .44 * Math.sin(phase * 2.001) + .16 * Math.sin(phase * 3.005)
          + .06 * Math.sin(phase * 4.012);
        samples[i] += level * attack * (strings * Math.exp(-4.4 * t)
          + harmonics * Math.exp(-10 * t));
      }
    }
    const early = Math.round(rate * .043);
    const late = Math.round(rate * .071);
    let felt = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      felt += .09 * (Math.random() - .5 - felt);
      samples[i] += .065 * felt * (1 - Math.exp(-180 * t)) * Math.exp(-42 * t);
      if (i >= early) samples[i] += .14 * samples[i - early];
      if (i >= late) samples[i] += .09 * samples[i - late];
      samples[i] *= Math.min(1, (samples.length - i - 1) / (.16 * rate));
    }
    return buffer;
  }
  const bell = $('bell');
  const sound = new Audio('assets/notification.wav');
  sound.preload = 'auto';
  let lastChime = -Infinity;
  let fallback, activeTone, feedbackTimer;

  function hint(text) {
    clearTimeout(feedbackTimer);
    const status = $('soundStatus');
    status.textContent = text;
    feedbackTimer = setTimeout(() => { status.textContent = ''; }, 5000);
  }

  let notificationsMuted = localStorage.getItem('notifications-muted') === 'true';
  function updateBell() {
    bell.setAttribute('aria-pressed', String(notificationsMuted));
    bell.title = notificationsMuted ? 'Bildirim seslerini aç' : 'Bildirim seslerini kapat';
    if (muted || notificationsMuted) {
      sound.pause();
      activeTone?.stop();
    }
  }

  // Keep Web Audio available if the browser blocks media playback.
  function prepareAudio() {
    if (muted || notificationsMuted || !window.AudioContext) return;
    try {
      fallback ??= new AudioContext();
      if (fallback.state !== 'running') fallback.resume().catch(() => {});
    } catch { /* The native player can still play the WAV file. */ }
  }
  document.addEventListener('click', prepareAudio);
  document.addEventListener('keydown', prepareAudio);
  async function playChime() {
    if (muted || notificationsMuted) return;
    const now = performance.now();
    if (now - lastChime < 1500) return;
    lastChime = now;
    try {
      sound.currentTime = 0;
      await sound.play();
    } catch (error) {
      if (muted || notificationsMuted || error.name === 'AbortError') return;
      if (fallback?.state !== 'running') {

        hint('Ses başlatılamadı. Sohbet alanına dokunarak sesi etkinleştir.');
        return;
      }
      activeTone?.stop();
      activeTone = fallback.createBufferSource();
      activeTone.buffer = feltPiano(fallback);
      const level = fallback.createGain();
      level.gain.value = 5;
      activeTone.connect(level).connect(fallback.destination);
      activeTone.start();
    }
  }

  bell.onclick = () => {
    notificationsMuted = !notificationsMuted;
    localStorage.setItem('notifications-muted', String(notificationsMuted));
    lastChime = -Infinity;
    updateBell();
    hint(notificationsMuted ? 'Bildirim sesleri kapalı' :
      muted ? 'Bildirimler açık, genel ses kapalı' : 'Bildirim sesleri açık');
  };
  document.addEventListener('incoming-message', playChime);
  updateBell();
  const track = $('track');
  const saved = localStorage.getItem('room-track');
  if (saved && Array.from(track.options).some(o => o.value === saved)) track.value = saved;
  const chords = [
    [48,55,59,64], [45,52,55,60], [41,48,52,57], [43,50,53,59],
    [40,47,50,55], [45,52,55,60], [38,45,48,53], [43,50,57,59]
  ];
  const melody = [76,79,74,72,69,72,71,67,71,74,72,76,69,65,67,71];

  function synth(channel) {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    const output = ctx.createGain();
    output.gain.setValueAtTime(0, ctx.currentTime);
    output.gain.linearRampToValueAtTime(1, ctx.currentTime + .45);
    master.connect(output).connect(ctx.destination);
    // A quiet, damped reflection adds space to the instruments.
    if (!channel.fire && track.selectedIndex < 3) {
      const delay = ctx.createDelay();
      const filter = ctx.createBiquadFilter();
      const wet = ctx.createGain();
      delay.delayTime.value = .18;
      filter.frequency.value = 2300;
      wet.gain.value = .16;
      master.connect(delay).connect(filter).connect(wet).connect(output);
      wet.connect(delay);
    }
    const noise = ctx.createBuffer(1, ctx.sampleRate*4, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;

    function volume() {
      master.gain.setTargetAtTime(muted ? 0 : channel.slider.value/100, ctx.currentTime, .025);
    }
    volume();
    function play(source, start, duration, level, attack) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(level,start+attack);
      gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
      gain.connect(master);
      source.connect(gain);
    }
    function rustle(hz, level, start, length) {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.frequency.value = hz;
      source.connect(filter);
      if (length) {
        play(filter,start,length,level,.002);
      } else {
        const gain = ctx.createGain();
        gain.gain.value = level;
        filter.connect(gain).connect(master);
      }
      source.start(start,Math.random()*3);
      if (length) source.stop(start+length);
    }
    function note(midi, start, length, level, wave='sine', end=midi) {
      const osc = ctx.createOscillator();
      osc.type = wave;
      const freq = key => 440 * 2**((key-69)/12);
      osc.frequency.setValueAtTime(freq(midi),start);
      osc.frequency.exponentialRampToValueAtTime(freq(end),start+length);
      play(osc,start,length,level,.014);
      osc.start(start);
      osc.stop(start+length);
    }
    function piano(key, time, gain, length) {
      note(key,time,length,gain);
      note(key+12,time,length*.6,gain*.28);
      note(key+19,time,length*.32,gain*.1);
      note(key+.055,time+.009,length*.85,gain*.23);
    }

    const mode = channel.fire ? -1 : $('track').selectedIndex;
    if (mode === -1) rustle(280,.68,0);
    if (mode === 3) {
      rustle(1400,.26,0);
      rustle(6000,.055,0);
    }
    if (mode === 4) rustle(520,.21,0);
    let step = 0, next = ctx.currentTime+.04;
    function schedule() {
      if (next < ctx.currentTime) next = ctx.currentTime+.02;
      while (next < ctx.currentTime+1) {
        if (mode === -1 || mode === 3) {
          const rain = mode === 3;
          rustle(600+Math.random()*3200, rain ? .035 : .15+Math.random()*.36, next, .04+Math.random()*.17);
          next += rain ? .03+Math.random()*.07 : .04+Math.random()**2*.62;
        } else if (mode === 4) {
          const key = 88+Math.random()*8;
          note(key,next,.26,.026,'sine',key+6);
          note(key+4,next+.22,.32,.019,'sine',key-1);
          next += 3+Math.random()*6;
        } else {
          const beat = step%8;
          const bar = Math.floor(step/8);
          const chord = chords[bar%8];
          const jazz = mode === 2;
          const lofi = mode === 1;
          if (!mode) {
            const pattern = bar%2 ? [0,2,3,1,2,3,2,1] : [0,1,2,3,1,2,3,2];
            if (beat!==7 || bar%4!==3) piano(chord[pattern[beat]],next,beat%4 ? .074 : .105,3.4);
          } else {
            if (beat%4===0) note(chord[0]-12,next,1.7,.19);
            if (beat===0 || beat===5) chord.slice(1).forEach(k => piano(k,next,.073,jazz ? 1.4 : 2.8));
            rustle(jazz ? 7000 : 3800,.035,next,.13);
            if (lofi && beat%4===0) note(46,next,.33,.28,'sine',27);
            if (beat%4===2) rustle(2000,.08,next,.23);
          }
          if (beat===0 || beat===4) {
            const key = bar%16 < 8 ? melody[Math.floor(step/4)%16] : chord[beat===0 ? 2 : 3]+12;
            piano(key,next+.02,.078,2.6);
          }
          if (jazz && beat===7) piano(chord[2]+12,next,.64*.1,.8);
          next += jazz ? (beat%2 ? .23 : .45) : lofi ? .43 : .54;
          step++;
        }
      }
    }
    schedule();
    const timer = setInterval(schedule,350);
    return { ctx, volume, close() {
      clearInterval(timer);
      if (ctx.state !== 'running') return ctx.close();
      const current = output.gain.value;
      output.gain.cancelScheduledValues(ctx.currentTime);
      output.gain.setValueAtTime(current, ctx.currentTime);
      output.gain.linearRampToValueAtTime(0, ctx.currentTime+.24);
      setTimeout(() => ctx.close(), 300);
    } };
  }

  const channels = ['fire','music'].map(id => {
    const channel = { fire:id==='fire', slider:$(id+'Volume'), button:$(id+'Play') };
    channel.slider.value = localStorage.getItem(channel.slider.id) ?? channel.slider.value;
    channel.slider.oninput = () => {
      localStorage.setItem(channel.slider.id, channel.slider.value);
      channel.audio?.volume();
    };
    channel.button.onclick = () => {
      if (!channel.audio) channel.audio = synth(channel);
      channel.playing = !channel.playing;
      const { playing, button, audio } = channel;
      if (playing) audio.ctx.resume();
      else audio.ctx.suspend();
      button.setAttribute('aria-pressed', String(playing));
      button.setAttribute('aria-label', (channel.fire ? 'Şömine çıtırtısını' : 'Müziği') + (playing ? ' duraklat' : ' oynat'));
    };
    return channel;
  });
  $('prev').onclick = () => change(-1);
  $('next').onclick = () => change(1);
  function change(direction) {
    track.selectedIndex = (track.selectedIndex + direction + track.length) % track.length;
    track.onchange();
  }
  track.onchange = () => {
    localStorage.setItem('room-track', track.value);
    const music = channels[1];
    music.audio?.close();
    music.audio = music.playing ? synth(music) : null;
  };
  $('mute').onclick = () => {
    muted = !muted;
    updateBell();
    $('mute').setAttribute('aria-pressed', String(muted));
    $('mute').title = muted ? 'Sesleri aç' : 'Tümünü sustur';
    $('mute').setAttribute('aria-label', $('mute').title);
    channels.forEach(channel => channel.audio?.volume());
  };
})();
