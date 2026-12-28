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
float _DayPhase;
float3 atmosphere(float3 rgb){
 float3 peach=rgb*float3(1.18,.83,.69)+float3(.073,.029,.023);
 float3 moon=rgb*float3(.105,.167,.35)+float3(.009,.014,.046);
 return lerp(lerp(rgb,peach,saturate(-_DayPhase)),moon,saturate(_DayPhase));
}
