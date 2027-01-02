// The Golden Gate at any hour of a day. One picture, drawn from where the sun is.
const vertex=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`
const fragment=`#version 300 es
precision highp float;
uniform vec2 size;uniform float time,sun,way,mist;out vec4 color;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
const float H=.43,A=.088,B=-.385,k=1.25;
vec2 sunAt(){return vec2(mix(-.15,.15,way),H+sun*.66);}
float night(){return smoothstep(.02,-.3,sun);}
vec3 warm(){return mix(vec3(1.,.42,.16),vec3(1.,.95,.86),smoothstep(.0,.5,sun));}
vec3 sky(vec2 q){
  float day=smoothstep(-.06,.42,sun),low=exp(-pow((sun-.015)/.17,2.)),n=night(),up=clamp((q.y-H)/.57,0.,1.);
  vec3 top=mix(vec3(.11,.15,.33),vec3(.10,.30,.60),day),foot=mix(vec3(.55,.42,.46),vec3(.64,.79,.88),day);
  top=mix(top,vec3(.006,.011,.034),n);foot=mix(foot,vec3(.035,.055,.13),n);
  vec3 c=mix(foot,top,pow(up,.62));
  float d=length((q-sunAt())*vec2(1.,1.25));
  c+=vec3(1.,.40,.13)*low*exp(-up*5.5)*(.28+.75*exp(-d*2.6));
  c+=warm()*(.42*exp(-d*7.)+.16*exp(-d*2.4))*(1.-n)*(.45+.55*low);
  return c;
}
float ridge(float x,float s){return fbm(vec2(x*2.1+s,s))*.17+noise(vec2(x*9.+s,1.))*.012;}
// The bridge is one upright plane running away from us, so its far end is truly smaller.
vec3 bridge(vec2 q,float shift){
  float x=q.x,u=(x-A-shift)/(B-k*x),w=1.+k*u;
  if(w<.35||u>1.9)return vec3(0.);
  float y=(q.y-H)*w/.118+.62,fu=max(fwidth(u),1e-5),fy=max(fwidth(y),1e-5),c=0.,lamp=0.;
  for(int i=0;i<2;i++){
    float t=float(i),d=abs(u-t),wide=.026-.007*smoothstep(.9,3.4,y);
    c=max(c,clamp(.5+(wide-d)/fu,0.,1.)*clamp(.5+(3.42-y)/fy,0.,1.)*step(-.1,y));
    lamp+=exp(-(pow((u-t)/fu,2.)+pow((y-3.48)/fy,2.))*.16);
  }
  c=max(c,clamp(.5+(.055-abs(y-1.))/fy,0.,1.));
  float m=u<0.?1.05+2.3*pow(max(0.,1.+u/.62),1.35):u<=1.?1.14+2.24*pow(abs(u*2.-1.),2.):1.05+2.3*pow(max(0.,1.-(u-1.)/.62),1.35);
  float line=clamp(.5+(.016-abs(y-m)*.9)/fy+.35,0.,1.);
  c=max(c,line*.95);
  float s=abs(fract(u*26.)-.5)/26.,hang=clamp(.5+(.0011-abs(.5/26.-s))/fu+.1,0.,1.)*step(1.,y)*step(y,m);
  c=max(c,hang*.5*smoothstep(1.,.25,fu*26.));
  float post=(fract(u*13.)-.5)/13.;
  lamp+=.9*exp(-(pow(post/fu,2.)+pow((y-1.16)/fy,2.))*.2);
  return vec3(c,lamp,clamp((y-.2)/3.2,0.,1.));
}
void main(){
  float px=1./size.y;vec2 q=vec2((gl_FragCoord.x-.5*size.x)*px,gl_FragCoord.y*px);
  float n=night(),day=smoothstep(-.06,.42,sun);vec2 at=sunAt();vec3 c;
  vec3 haze=sky(vec2(q.x,H+.03)),lampc=vec3(1.,.72,.36);
  if(q.y>H){
    c=sky(q);
    vec2 star=q*size.y/7.;vec2 cell=floor(star);float h=hash(cell);
    c+=step(.985,h)*n*smoothstep(.34,0.,length(fract(star)-.5))*(.45+.35*sin(time*1.3+h*400.))*smoothstep(H+.05,H+.3,q.y);
    float d=length(q-at),disc=smoothstep(.0215,.0185,d);c+=warm()*disc*2.4*smoothstep(-.12,0.,sun);
    vec2 cp=vec2(q.x/(q.y-H+.16),1./(q.y-H+.16))*vec2(.9,1.15);float cl=smoothstep(.50,.86,fbm(cp+vec2(time*.012,0.)));
    vec3 lit=mix(mix(vec3(.96,.50,.34),vec3(1.),day),vec3(.05,.07,.13),n);c=mix(c,lit,cl*.55*smoothstep(H,H+.14,q.y));
    float far=H+.018+ridge(q.x*.8,4.)*smoothstep(.75,-.35,q.x)*.95;
    vec3 land=mix(vec3(.10,.15,.13),haze,.52-.12*day);land=mix(land,vec3(.012,.018,.034),n*.86);
    c=mix(c,land,smoothstep(px,-px,q.y-far));
  }else{
    float dy=H-q.y,z=1./(dy+.012);
    vec2 w=vec2(q.x*z*1.1,z*1.9);float r=fbm(w*vec2(1.2,2.6)+vec2(time*.10,time*.24))-.47,r2=noise(w*vec2(6.,15.)+vec2(0.,time*.8))-.5;
    vec2 m=vec2(q.x+r*.05,H+dy*.92+(r*.16+r2*.03)*smoothstep(0.,.12,dy));
    vec3 deep=mix(vec3(.012,.085,.105),vec3(.004,.010,.022),n);
    float f=mix(.10,.72,exp(-dy*7.5));
    c=mix(deep,sky(m)*.82,f);
    float lane=exp(-pow((q.x-at.x+r*.10)/(.022+dy*.20),2.)),chop=smoothstep(.02,.30,r+r2*.62+.10*exp(-dy*9.));
    c+=warm()*lane*chop*(.95-.45*day)*smoothstep(-.10,.04,sun)*exp(-dy*2.1);
    float col=exp(-pow((fract(q.x*9.+r*.5)-.5)*5.,2.));c+=lampc*n*col*exp(-dy*13.)*smoothstep(-.05,.3,r+.15)*.5;
  }
  vec3 back=bridge(q,.024),front=bridge(q,0.);
  vec3 paint=vec3(.69,.19,.11),lightc=mix(mix(vec3(1.05,.60,.42),vec3(1.08,1.04,.98),day),vec3(.07,.075,.13),n);
  vec3 steel=paint*lightc+lampc*n*.30*paint*(1.-front.z);
  c=mix(c,mix(steel*.55,haze,.16),back.x);
  for(int i=0;i<2;i++){
    float t=float(i),w=1.+k*t,x0=(A+B*t)/w,y=(q.y-H)*w/.118+.62,fy=fwidth(y),bar=0.;
    for(int j=0;j<4;j++)bar=max(bar,clamp(.5+(.085-abs(y-(1.62+float(j)*.56)))/fy,0.,1.));
    c=mix(c,mix(steel*.78,haze,.08+.14*t),bar*step(x0,q.x)*step(q.x,x0+.024/w));
  }
  c=mix(c,mix(steel,haze,.06),front.x);
  // Headland we stand on, under the near end.
  float near=H-.42+ridge(q.x*2.+1.,9.)*.5+.30*smoothstep(-.02,.27,q.x);
  // Fog comes in under the deck, and the towers stand out of it.
  float bank=fbm(vec2(q.x*2.3-time*.030,(q.y-H)*7.+time*.008)),lid=H+.055+mist*.13*bank;
  float fog=mist*smoothstep(lid+.055,lid-.07,q.y)*smoothstep(H-.17,H-.01,q.y)*smoothstep(.20,.62,bank+mist*.22);
  vec3 fogc=mix(mix(vec3(.93,.66,.55),vec3(.94,.96,.97),day),vec3(.085,.105,.17),n)+warm()*.16*exp(-length(q-at)*3.)*(1.-n);
  c=mix(c,fogc,clamp(fog,0.,1.)*.93);
  float beam=step(.02,n);c+=(lampc*(front.y+back.y*.4))*beam*n*1.15;
  vec3 turf=mix(vec3(.065,.085,.05)*(.55+.7*fbm(q*34.)),vec3(.006,.010,.016),n)*(.5+.8*day)+vec3(.20,.07,.02)*(1.-day)*(1.-n)*.3;
  c=mix(c,turf,smoothstep(px,-px,q.y-near));
  c*=mix(1.,.50,smoothstep(.34,.0,q.y));
  c=c/(1.+c*.20)*1.12;c=pow(clamp(c,0.,1.),vec3(.92));c+=(hash(gl_FragCoord.xy+fract(time))-.5)/255.;
  color=vec4(c,1.);
}`

// Sunrise and sunset in San Francisco, close enough to set a clock by.
export function daylight(day){
  const date=new Date(day+'T12:00:00'),n=Math.ceil((date-new Date(date.getFullYear(),0,0))/864e5),rad=Math.PI/180
  const tilt=-23.44*Math.cos(rad*360/365*(n+10)),B=rad*360/365*(n-81),drift=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B)
  const half=Math.acos((Math.sin(-.833*rad)-Math.sin(37.77*rad)*Math.sin(tilt*rad))/(Math.cos(37.77*rad)*Math.cos(tilt*rad)))/rad/15
  const noon=12+(122.42-120)*4/60-drift/60+(n>73&&n<307?1:0)
  return {rise:noon-half,set:noon+half,peak:Math.sin((90-37.77+tilt)*rad)}
}

export function paint(canvas,day){
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'low-power'})
  if(!gl)return null
  const make=(type,text)=>{const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);return s}
  const program=gl.createProgram()
  gl.attachShader(program,make(gl.VERTEX_SHADER,vertex));gl.attachShader(program,make(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){console.error(gl.getProgramInfoLog(program),gl.getShaderInfoLog(gl.getAttachedShaders(program)[1]));return null}
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0)
  const at=Object.fromEntries(['size','time','sun','way','mist'].map(k=>[k,gl.getUniformLocation(program,k)])),{rise,set,peak}=daylight(day)
  return {
    draw(hour,time){
      const ratio=Math.min(devicePixelRatio||1,1.5),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      const t=(hour%24+24)%24,way=(t-rise)/(set-rise),up=Math.sin(Math.PI*way),low=way>1?way-1:-way
      gl.viewport(0,0,w,h)
      gl.uniform2f(at.size,w,h);gl.uniform1f(at.time,time);gl.uniform1f(at.way,way)
      gl.uniform1f(at.sun,way>=0&&way<=1?up*peak*1.25:-Math.min(1,low*1.9))
      gl.uniform1f(at.mist,Math.max(0,Math.exp(-(((t-8.7)/2.3)**2)),.62*Math.exp(-(((t-19.2)/2)**2))))
      gl.drawArrays(gl.TRIANGLES,0,3)
    },
    stop(){gl.getExtension('WEBGL_lose_context')?.loseContext()}
  }
}
