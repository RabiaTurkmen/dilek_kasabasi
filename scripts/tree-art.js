const ornamentNames = ['Boş dal','Nar kırmızısı','Altın','İnci','Kurdele','Yıldız','Pembe'];
const initialDesign = () => ({top:0,scene:0,lights:0,balls:[1,3,2,4,5,1,3,1,2,4,3,1,4,2,1,3,5,2]});

// Each palette uses the same four base colors stored in the tree's style field.
const paletteSize = 4;
function treeTone(tree) {
  return (tree?.style ?? 0) + (tree?.design?.pastel ? paletteSize : 0);
}

function paintTree(root,tree,place) {
  const design = tree.design || initialDesign();
  const spots = [[49,15],[39,25],[57,27],[48,34],[32,39],[62,40],[43,47],[69,50],
    [26,53],[55,55],[36,62],[75,63],[20,68],[50,68],[63,73],[31,78],[82,77],[45,84]];
  root.className = 'fir';
  root.innerHTML = '<img alt="" class="foliage" loading="lazy" src="assets/wish-pine.webp"><i class="crown"></i>';
  root.querySelector('img').classList.add('tone'+treeTone(tree));
  root.querySelector('.crown').classList.add(['star','bow','bare'][design.top]);
  if (design.lights !== 2) {
    for (let row=0;row<5;row++) {
      const count = 6 + row*3;
      for (let i=0;i<=count;i++) {
        const x = i/count*2-1;
        const light = document.createElement('i');
        light.className = 'light';
        light.style.left = (50+x*(9+row*7))+'%';
        light.style.top = (18+row*14+5*(1-x*x)+x*2*(row%2 ? 1 : -1))+'%';
        if (design.lights === 1) light.style.color = ['#ffb3bb','#9ffaff','#ffd14b','#d1f58a'][i%4];
        root.append(light);
      }
    }
  }
  spots.forEach(([x,y],i) => {
    const dot = document.createElement(place ? 'button':'i');
    dot.style.left = x+'%';
    dot.style.top = y+'%';
    const update = () => {
      const gift = tree.hung?.[i];
      if (gift != null) {
        dot.className = 'ornament hung';
        dot.innerHTML = giftIcon(gift);
        dot.title = giftNames[gift];
        if (place) {
          dot.disabled = true;
          dot.setAttribute('aria-label',(i+1)+'. dal, '+giftNames[gift]+' hediyesi');
        }
        return;
      }
      const type = design.balls[i];
      dot.className = 'ornament o'+type;
      if (place) dot.setAttribute('aria-label',(i+1)+'. dal, '+ornamentNames[type]);
    };
    update();
    if (place) {
      dot.type = 'button';
      dot.onclick = () => { place(i); update(); };
    }
    root.append(dot);
  });
}
