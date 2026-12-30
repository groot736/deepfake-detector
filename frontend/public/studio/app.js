const $ = id => document.getElementById(id);

const frame=$('frame'),ctx=frame.getContext('2d',{willReadFrequently:true});
const video=$('video');
let original, edges, url, generation=0;
function overlay(){
  const amount=Number($('mix').value)/100;
  $('amount').textContent=Math.round(amount*100)+'%';
  const output=new ImageData(original.width,original.height);
  for(let i=0;i<output.data.length;i+=4){
    const strength=edges[i/4]*amount;
    for(let j=0;j<3;j++) output.data[i+j]=original.data[i+j]*(1-amount)+strength*[.26,.94,1][j];
    output.data[i+3]=255;
  }
  ctx.putImageData(output,0,0);
}
function inspect(){
  const {width:w,height:h}=frame;
  original=ctx.getImageData(0,0,w,h);
  const values=new Uint8Array(w*h),bins=new Uint32Array(64);
  edges=new Uint8ClampedArray(w*h);
  let sum=0,count=0;
  for(let i=0;i<values.length;i++){
    const a=i*4,p=original.data;
    values[i]=Math.round(.299*p[a]+.587*p[a+1]+.114*p[a+2]);
    bins[values[i]>>2]++;sum+=values[i];
  }
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x;
    const d=Math.abs(values[i+1]-values[i-1])+Math.abs(values[i+w]-values[i-w]);
    edges[i]=d*3;
    if(d>45)count++;
  }
  const chart=$('hist').getContext('2d');
  chart.clearRect(0,0,486,170);chart.fillStyle='#65edf2';
  const peak=Math.sqrt(Math.max(...bins));
  bins.forEach((n,i)=>chart.fillRect(i*7.6,170,5.8,-Math.sqrt(n)/peak*168));
  $('size').textContent=w+' × '+h+' sample';
  $('light').textContent=(sum/values.length).toFixed(1)+' / 255';
  $('detail').textContent=(count*100/values.length).toFixed(2)+'%';
  overlay();
}
function clearMedia(){
  generation++;
  video.onloadeddata=video.onseeked=video.onerror=null;
  video.removeAttribute('src');video.load();
  if(url)URL.revokeObjectURL(url);
  $('scrub').hidden=true;
}
function sample(){
  clearMedia();frame.width=960;frame.height=540;
  const gradient=ctx.createLinearGradient(0,0,0,540);
  gradient.addColorStop(0,'#1569a4');gradient.addColorStop(.55,'#ffbb8a');gradient.addColorStop(1,'#fffad5');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,960,540);
  ctx.fillStyle='#fff2c2';ctx.beginPath();ctx.arc(644,210,96,0,Math.PI*2);ctx.fill();
  for(let i=0;i<5;i++){
    ctx.fillStyle=['#ac8281','#6a637e','#334c6e','#203355','#101d38'][i];
    ctx.beginPath();ctx.moveTo(0,540);
    for(let x=0;x<=960;x+=2){
      const s=x+110*i;
      ctx.lineTo(x,252+52*i+61*Math.sin(s/121)+19*Math.cos(s/29)+8*Math.sin(s/6)+5*Math.cos(s*4));
    }
    ctx.lineTo(960,540);ctx.fill();
  }
  $('mix').value=26;$('name').textContent='Sample landscape';
  $('status').textContent='Adjust the overlay to reveal transitions in brightness. Files stay in this tab.';
  inspect();
}
function draw(media,w,h,name){
  const scale=Math.min(1,1200/Math.max(w,h));
  frame.width=Math.max(1,Math.round(w*scale));frame.height=Math.max(1,Math.round(h*scale));
  ctx.drawImage(media,0,0,frame.width,frame.height);$('name').textContent=name;inspect();
  $('status').textContent='Measured on a resized frame. Edge strength responds to contrast, noise and detail.';
}
$('demo').onclick=sample;
$('mix').oninput=overlay;
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';clearMedia();const request=generation;
  function failed(){$('status').textContent='Could not read this file. Try JPEG, PNG, WebP, MP4 or WebM.'}
  if(file.type.startsWith('video/')){
    url=URL.createObjectURL(file);
    video.onerror=failed;
    video.onloadeddata=()=>{
      $('scrub').hidden=false;$('position').max=video.duration;$('position').value=0;
      video.onseeked=()=>draw(video,video.videoWidth,video.videoHeight,file.name);
      video.onseeked();
    };
    video.src=url;video.preload='auto';
    $('position').oninput=()=>{video.currentTime=Number($('position').value)};
  }else try{
    const img=await createImageBitmap(file);
    if(request===generation)draw(img,img.width,img.height,file.name);
    img.close();
  }catch{if(request===generation)failed()}
};
$('save').onclick=()=>{
  const link=document.createElement('a');
  link.download='frame.png';link.href=frame.toDataURL();link.click()
};
sample();

