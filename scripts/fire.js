(() => {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sparks = Array.from({ length:18 }, () => ({
    offset: Math.random(), x:120 + Math.random()*240, speed:1800 + Math.random()*2300
  }));
  let frame, last = 0, visible = false;

  function draw(time) {
    frame = requestAnimationFrame(draw);
    if (time - last < 40) return;
    last = time;
    const t = time / 900;
    ctx.clearRect(0,0,480,380);
    for (let i = 0; i < 11; i++) {
      const x = 145 + i * 19;
      const y = 230 + Math.abs(i-5)*4;
      const h = (145 - Math.abs(i-5)*18) * (1 + .22*Math.sin(t*5+i) + .1*Math.cos(t*9-i));
      const sway = Math.sin(t*3+i)*16;
      const light = ctx.createLinearGradient(x,y,x,y-h);
      light.addColorStop(0,'#ffbe4466');
      light.addColorStop(.5,'#ff9329bb');
      light.addColorStop(1,'#ffae3100');
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(x-16,y);
      ctx.bezierCurveTo(x-24,y-h*.45,x+20+sway,y-h*.62,x+sway,y-h);
      ctx.bezierCurveTo(x+40+sway,y-h*.58,x+4,y-h*.42,x+16,y);
      ctx.fill();
    }
    for (const spark of sparks) {
      const u = (time/spark.speed + spark.offset)%1;
      ctx.fillStyle = 'rgba(255,192,84,' + Math.sin(Math.PI*u) + ')';
      ctx.fillRect(spark.x+12*Math.sin(t*3+spark.x),255-u*245,2,4);
    }
  }
  function update() {
    cancelAnimationFrame(frame);
    ctx.clearRect(0,0,480,380);
    if (visible && !reduced.matches) frame = requestAnimationFrame(draw);
  }
  reduced.addEventListener('change', update);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
})();
