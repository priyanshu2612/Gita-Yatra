Shader "Yatra/Breeze" {
 SubShader {
 Tags {"RenderPipeline"="UniversalPipeline" "Queue"="Transparent" "RenderType"="Transparent"}
 Pass {
 Blend SrcAlpha OneMinusSrcAlpha
 ZWrite Off Cull Off
 HLSLPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
 #include "Paint.hlsl"
 struct V {float4 pos:SV_POSITION;float2 uv:TEXCOORD0;float4 params:TEXCOORD1;};
 V vert(float3 p:POSITION,float2 uv:TEXCOORD0,float4 id:COLOR){
 V o;float t=_Time.y;
 float a=id.g*6.28;
 float2 scale=1;float opacity=1;float motion=0;
 if(id.r<.5){
  float age=frac(id.g+t*.47);
  p+=float3(age*sin(a*3),age*(1.15+id.b),-age*.72);
  opacity=sin(age*3.14)*.23;
  scale=(.43+age*1.35)*float2(1.3,.82);
  motion=a+t*.54;
 }else if(id.r<1.5){
  float flee=1-smoothstep(.65,3.6,length(_Hero.xz-p.xz));
  p.xz+=flee*normalize(p.xz-_Hero.xz+.01)*2.;
  p+=float3(sin(t*.91+a)*1.32,sin(t*2.7+a)*.19+flee,cos(t*1.27+a)*.68);
  motion=sin(t*19+a);
  scale=float2(.125*(.6+.4*abs(motion)),.095);
  opacity=1-smoothstep(13.,28.,length(p-_WorldSpaceCameraPos));
 }else{
  float phase=id.b+t*.16;
  p+=float3(18*sin(phase),sin(t*.76+a)*.64,14*cos(phase));
  motion=sin(t*4+a);
  scale=float2(1.07,.59);
  opacity=.73*(1-smoothstep(62.,134.,length(p-_WorldSpaceCameraPos)));
 }
 p+=(UNITY_MATRIX_V[0].xyz*uv.x*scale.x+UNITY_MATRIX_V[1].xyz*uv.y*scale.y);
 o.pos=TransformWorldToHClip(p);o.uv=uv;o.params=float4(id.r,opacity,motion,id.b);return o;
 }
 half4 frag(V i):SV_Target{
 float2 uv=i.uv;float w=abs(uv.x);float t=i.params.z;
 float a=i.params.y;
 if(i.params.x<.5){
  float plume=fb(uv*2.7+t);
  return half4(.82,.946,1,a*saturate(1-dot(uv,uv))*(.32+plume));
 }
 if(i.params.x<1.5){
  float2 q=float2(w-.47,uv.y-.19*t);
  float r=min(length((q-float2(.02,.21))*float2(2.2,2.1)),length((q+float2(.14,.28))*float2(3.3,3.1)));
  float3 color=lerp(float3(1,.41,.018),float3(1,.902,.31),i.params.w);
  return half4(color*lerp(1.,.36,smoothstep(.72,.98,r)),a*(1-smoothstep(.85,1.,r)));
 }
 float wingLine=uv.y-(w*.59*t+.34*sin(w*3.14)-.17);
 return half4(.074,.138,.17,a*(1-smoothstep(.05,.16,abs(wingLine)+w*.05))*(1-smoothstep(.72,1.,w)));
 }
 ENDHLSL
 }
 }
}
