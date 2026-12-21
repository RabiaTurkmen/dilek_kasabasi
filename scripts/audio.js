// Two local audio graphs. No media request or audio context before a user gesture.
(() => {
  const $ = id => document.getElementById(id);
  let muted = false;
  const chords = [
    [48,55,59,64], [45,52,55,60], [41,48,52,57], [43,50,53,59],
    [40,47,50,55], [45,52,55,60], [38,45,48,53], [43,50,57,59]
  ];
  const melody = [76,79,74,72,69,72,71,67,71,74,72,76,69,65,67,71];

  function synth(channel) {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.connect(ctx.destination);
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
    }

    const mode = channel.fire ? -1 : $('track').selectedIndex;
    if (mode === -1) rustle(280,.52,0);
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
          rustle(600+Math.random()*3200, rain ? .035 : .065+Math.random()*.22, next, .04+Math.random()*.17);
          next += rain ? .03+Math.random()*.07 : .04+Math.random()**2*.62;
        } else if (mode === 4) {
          const key = 88+Math.random()*8;
          note(key,next,.26,.026,'sine',key+6);
          note(key+4,next+.22,.32,.019,'sine',key-1);
          next += 3+Math.random()*6;
        } else {
          const beat = step%8;
          const chord = chords[Math.floor(step/8)%8];
          const jazz = mode === 2;
          const lofi = mode === 1;
          if (!mode) {
            piano(chord[[0,1,2,3,1,2,3,2][beat]],next,.11,3.4);
          } else {
            if (beat%4===0) note(chord[0]-12,next,1.7,.19);
            if (beat===0 || beat===5) chord.slice(1).forEach(k => piano(k,next,.073,jazz ? 1.4 : 2.8));
            rustle(jazz ? 7000 : 3800,.035,next,.13);
            if (lofi && beat%4===0) note(46,next,.33,.28,'sine',27);
            if (beat%4===2) rustle(2000,.08,next,.23);
          }
          if (beat===0 || beat===4) piano(melody[Math.floor(step/4)%16],next,.078,2.6);
          if (jazz && beat===7) piano(chord[2]+12,next,.64*.1,.8);
          next += jazz ? (beat%2 ? .23 : .45) : lofi ? .43 : .54;
          step++;
        }
      }
    }
    schedule();
    const timer = setInterval(schedule,350);
    return { ctx, volume, close() { clearInterval(timer); ctx.close(); } };
  }

  const channels = ['fire','music'].map(id => {
    const channel = { fire:id==='fire', slider:$(id+'Volume'), button:$(id+'Play') };
    channel.slider.oninput = () => channel.audio?.volume();
    channel.button.onclick = () => {
      if (!channel.audio) channel.audio = synth(channel);
      channel.playing = !channel.playing;
      const { playing, button, audio } = channel;
      if (playing) audio.ctx.resume();
      else audio.ctx.suspend();
      button.textContent = playing ? 'Ⅱ' : '▶';
      button.setAttribute('aria-label', (channel.fire ? 'Şömine çıtırtısını' : 'Müziği') + (playing ? ' duraklat' : ' oynat'));
    };
    return channel;
  });
  $('track').onchange = () => {
    const music = channels[1];
    music.audio?.close();
    music.audio = music.playing ? synth(music) : null;
  };
  $('mute').onclick = () => {
    muted = !muted;
    $('mute').setAttribute('aria-pressed', String(muted));
    $('mute').textContent = muted ? 'Sesleri aç' : 'Tümünü sustur';
    channels.forEach(channel => channel.audio?.volume());
  };
})();
