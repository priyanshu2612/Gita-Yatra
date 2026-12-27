Shader "Yatra/Artisan" {
 Properties {
 _Tint ("Clay",Color)=(1,1,1,1)
 _Finish ("Surface",Float)=0
 }
 SubShader {
 Tags {"RenderPipeline"="UniversalPipeline" "RenderType"="Opaque"}
 Pass {
 Cull Off
 HLSLPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
 #include "Paint.hlsl"
 CBUFFER_START(UnityPerMaterial)
 float4 _Tint;
 float _Finish;
 CBUFFER_END
 struct V{float4 pos:SV_POSITION; float3 world:TEXCOORD0; float3 normal:TEXCOORD1; float3 paint:COLOR;};
 V vert(float3 p:POSITION,float3 n:NORMAL,float4 paint:COLOR){
 V o;
 float3 w=TransformObjectToWorld(p);
 if(_Finish==4)w.z+=.14*sin(w.x*3.7+w.y*1.5-_Time.y*4.5);
 o.world=w;o.normal=TransformObjectToWorldNormal(n);
 o.pos=TransformWorldToHClip(w);
 o.paint=_Tint.rgb*paint.rgb;
 return o;
 }
 half4 frag(V i):SV_Target {
 clearSightline(i.world,i.pos.xy);
 float3 p=i.world, n=normalize(i.normal), view=normalize(_WorldSpaceCameraPos-p);
 float2 q=p.xy+p.z*float2(.61,.86);
 float wear=fb(q*1.8);
 float grain=fb(q*13+wear);
 float pores=noise2(q*39);
 float3 base=i.paint;
 float3 glint=0;
 Light sun=GetMainLight(TransformWorldToShadowCoord(p));
 float facing=dot(n,sun.direction);
 float light=smoothstep(-.22,.78,facing+.17*(grain-.5))*sun.shadowAttenuation;
 float fix=1-smoothstep(14.,42.,distance(p,_WorldSpaceCameraPos));
 if(_Finish==1){
  float2 uv=float2(p.x+.67*p.z,p.y);
  float ring=fb(uv*float2(14,1.8)+.56*wear);
  base*=.69+.62*ring;
 }else if(_Finish==2){
  float3 halfDir=normalize(view+sun.direction);
  glint=float3(.92,.56,.14)*pow(saturate(dot(n,halfDir)),18)*sun.shadowAttenuation;
 }else if(_Finish==3){
  glint=base*(.69+.18*sin(_Time.y*7+p.x));
 }else if(_Finish==5){
  float streak=noise2(float2((p.x+p.z)*37,p.y*2.3+wear));
  base*=.65+.67*streak;
 }else{
  float seam=smoothstep(.43,.49,abs(frac(p.y*2+.037*grain)-.5))*(1-abs(n.y));
  base*=1-.12*seam;
  base=lerp(base,base*float3(.54,.68,.55),smoothstep(.66,.85,wear)*.6);
 }
 base*=.82+.35*wear+(.31*(grain-.5)+.115*(pores-.5))*fix;
 float3 sky=lerp(float3(.32,.26,.24),float3(.59,.71,.82),n.y*.5+.5);
 float3 col=base*(sky+light*float3(.78,.665,.43))+glint;
 col+=base*.09*pow(1-saturate(dot(n,view)),3);
 float air=1-exp(-max(0.,distance(p,_WorldSpaceCameraPos)-8)*.008);
 return half4(lerp(col,float3(.42,.714,.78),air),1);
 }
 ENDHLSL
 }
 UsePass "Universal Render Pipeline/Lit/ShadowCaster"
 }
}
