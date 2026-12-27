float rand2(float2 p){
 float3 v=frac(p.xyx*float3(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.33);
 return frac((v.x+v.y)*v.z);
}
float noise2(float2 p){
 float2 q=floor(p), f=frac(p);f=f*f*(3-2*f);
 return lerp(lerp(rand2(q),rand2(q+float2(1,0)),f.x),lerp(rand2(q+float2(0,1)),rand2(q+1),f.x),f.y);
}
float fb(float2 p){return noise2(p)*.55+noise2(p*2.07)*.28+noise2(p*4.34)*.17;}
float3 _Hero;
void clearSightline(float3 world,float2 pixel){
 float3 segment=_Hero+float3(0,.89,0)-_WorldSpaceCameraPos;
 float t=dot(world-_WorldSpaceCameraPos,segment)/max(.01,dot(segment,segment));
 if(t>.0 && t<.99){
  float r=length(world-(_WorldSpaceCameraPos+segment*t));
  float fade=smoothstep(.75,1.22,r/max(.23,t));
  clip(fade-.01-.91*rand2(floor(pixel)));
 }
}
