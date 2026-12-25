// Shapes that nobody could turn on a lathe. A body is described by its
// distance from any point and then skinned with one net of small quads.
// Plain numbers only, so that a worker can do it while the forest loads.
const {min,max,abs,sqrt,sin,cos,ceil,PI}=Math
export const clamp=(v,l,h)=>v<l?l:v>h?h:v
export const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
export const mix=(a,b,t)=>a+(b-a)*t
export const len=(x,y,z=0)=>sqrt(x*x+y*y+z*z)

// Blended union, difference and intersection. k is the width of the seam.
export const join=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return (a<b?a:b)-h*h*k*.25}
export const meet=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return (a>b?a:b)+h*h*k*.25}
export const carve=(a,b,k)=>meet(a,-b,k)
export const egg=(x,y,z,a,b,c)=>{
  const p=x/a,q=y/b,r=z/c,k=sqrt(p*p+q*q+r*r),u=p/a,v=q/b,w=r/c
  return k<1e-6?-min(a,b,c):k*(k-1)/sqrt(u*u+v*v+w*w)
}
export const slab=(x,y,z,a,b,c,r=0)=>{
  const p=abs(x)-a+r,q=abs(y)-b+r,s=abs(z)-c+r,P=max(p,0),Q=max(q,0),S=max(s,0)
  return sqrt(P*P+Q*Q+S*S)+min(max(p,q,s),0)-r
}
// A limb between two points with its own thickness at both ends.
export const limb=(x,y,z,a,b,r,s=r)=>{
  const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],p=x-a[0],q=y-a[1],o=z-a[2]
  const t=clamp((p*u+q*v+o*w)/(u*u+v*v+w*w),0,1),X=p-u*t,Y=q-v*t,Z=o-w*t
  return sqrt(X*X+Y*Y+Z*Z)-r-(s-r)*t
}

// Numbers that look random and are the same on every visit.
export const dice=(seed=1)=>()=>(seed=seed*16807%2147483647)/2147483647
const hash=(i,j,k)=>{let n=i*374761393+j*668265263+k*2147483629|0;n=(n^n>>>13)*1274126177|0;return ((n^n>>>16)>>>0)/4294967296}
export function lumps(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);x-=i;y-=j;z-=k
  x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z)
  const a=mix(hash(i,j,k),hash(i+1,j,k),x),b=mix(hash(i,j+1,k),hash(i+1,j+1,k),x),c=mix(hash(i,j,k+1),hash(i+1,j,k+1),x),d=mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),x)
  return mix(mix(a,b,y),mix(c,d,y),z)
}

// Skins the field f inside a box with cells of size h. paint(x,y,z,n,shade)
// may return [r,g,b,u,v]. shade is how much of the sky a point sees.
export function sculpt(f,[x0,y0,z0],[x1,y1,z1],h,{paint,dark=5,slope=1.12,polish=2}={}){
  const B=4,nx=ceil((x1-x0)/h/B)*B+1,ny=ceil((y1-y0)/h/B)*B+1,nz=ceil((z1-z0)/h/B)*B+1
  const val=new Float32Array(nx*ny*nz),sx=1,sy=nx,sz=nx*ny,reach=(B*.5*1.7321+1)*h*slope
  for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){
    const I=min(nx,i+B),J=min(ny,j+B),K=min(nz,k+B),far=f(x0+(i+B/2)*h,y0+(j+B/2)*h,z0+(k+B/2)*h),skip=abs(far)>reach
    for(let c=k;c<K;c++)for(let b=j;b<J;b++)for(let a=i;a<I;a++)val[a+b*sy+c*sz]=skip?far:f(x0+a*h,y0+b*h,z0+c*h)
  }
  const at=new Int32Array(nx*ny*nz).fill(-1),pos=[],index=[]
  const corner=[0,sx,sy,sx+sy,sz,sx+sz,sy+sz,sx+sy+sz],edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]]
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const o=i+j*sy+k*sz
    let inside=0
    for(let c=0;c<8;c++)if(val[o+corner[c]]<0)inside|=1<<c
    if(!inside||inside===255)continue
    let x=0,y=0,z=0,n=0
    for(const [a,b] of edges){
      if(!(inside>>a&1)===!(inside>>b&1))continue
      const u=val[o+corner[a]],t=u/(u-val[o+corner[b]])
      x+=(a&1)+((b&1)-(a&1))*t;y+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;z+=(a>>2)+((b>>2)-(a>>2))*t;n++
    }
    at[o]=pos.length/3;pos.push(x0+(i+x/n)*h,y0+(j+y/n)*h,z0+(k+z/n)*h)
  }
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const o=i+j*sy+k*sz,here=val[o]<0
    for(const [step,p,q] of [[sx,sy,sz],[sy,sz,sx],[sz,sx,sy]]){
      if(val[o+step]<0===here)continue
      const a=at[o],b=at[o-p],c=at[o-p-q],d=at[o-q]
      if(min(a,b,c,d)<0)continue
      if(here)index.push(a,b,c,a,c,d);else index.push(a,c,b,a,d,c)
    }
  }
  const count=pos.length/3,nor=new Float32Array(3*count),tint=new Float32Array(3*count),uv=new Float32Array(2*count),e=h*.6,n=[0,0,0]
  const lean=(x,y,z)=>{
    n[0]=f(x+e,y,z)-f(x-e,y,z);n[1]=f(x,y+e,z)-f(x,y-e,z);n[2]=f(x,y,z+e)-f(x,y,z-e)
    const l=sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])||1;n[0]/=l;n[1]/=l;n[2]/=l
    return l/(2*e)
  }
  for(let i=0;i<count;i++){
    let x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2]
    for(let k=0;k<polish;k++){const g=lean(x,y,z),d=clamp(f(x,y,z)/max(.5,g),-h*.5,h*.5);x-=n[0]*d;y-=n[1]*d;z-=n[2]*d}
    lean(x,y,z)
    // Hollows see less of the world around them.
    let shade=1
    for(let k=1;k<5;k++){const s=h*dark*k*k*.09+h*.5,d=f(x+n[0]*s,y+n[1]*s,z+n[2]*s);shade-=max(0,s-d)/s*(.34-.04*k)}
    shade=clamp(shade,.04,1)
    pos[3*i]=x;pos[3*i+1]=y;pos[3*i+2]=z;nor.set(n,3*i)
    const c=paint?paint(x,y,z,n,shade):[shade,shade,shade,0,0]
    tint[3*i]=c[0];tint[3*i+1]=c[1];tint[3*i+2]=c[2];uv[2*i]=c[3]||0;uv[2*i+1]=c[4]||0
  }
  return {pos:Float32Array.from(pos),nor,tint,uv,index:Uint32Array.from(index)}
}
