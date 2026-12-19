import * as T from 'three'
import {artwork,type StreetArt} from './contracts/establishing'
import {wallDecal} from './textures'
import {streetArt} from './art'

// Temporary proof using B's existing artwork until Claude's painters are integrated.
const proof:StreetArt={
  wall(g,w,h){
    const source=wallDecal('real')
    g.filter='grayscale(85%) contrast(115%)'
    g.drawImage(source.image as HTMLCanvasElement,503,211,1440,1310,0,0,w,h)
    source.dispose()
  },
  number(g,w,h){
    g.fillStyle='#dac8aa'; g.font='900 478px Helvetica Neue, sans-serif'
    g.fillText('03',0,496,w)
    g.globalCompositeOperation='destination-out'
    for(let i=0;i<8500;i++)g.fillRect(Math.random()*w,Math.random()*h,Math.random()*8,Math.random()*6)
  },
  voidIdle(g,w,h){
    g.fillStyle='#121a21';g.fillRect(0,0,w,h)
    g.fillStyle='#fff6dc';g.font='bold 172px monospace';g.fillText('VOID',38,248)
    const dots=g.getImageData(0,0,w,h).data
    g.fillStyle='#0d141b';g.fillRect(0,0,w,h)
    g.fillStyle='#eefaff';g.shadowColor='#badeff';g.shadowBlur=9
    for(let y=0;y<h;y+=9)for(let x=0;x<w;x+=9)if(dots[4*(x+y*w)]>120){
      g.beginPath();g.arc(x,y,3.5,0,Math.PI*2);g.fill()
    }
    g.shadowBlur=0;g.fillStyle='#e53311';g.fillRect(456,230,18,18)
    g.fillStyle='#06091040';for(let i=0;i<h;i+=4)g.fillRect(0,i,w,1)
  }
}
export function paint(id:keyof StreetArt, art:StreetArt=new URLSearchParams(location.search).has('proof')?proof:streetArt){
  const c=document.createElement('canvas')
  ;[c.width,c.height]=artwork[id]
  art[id](c.getContext('2d')!,c.width,c.height)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return t
}
