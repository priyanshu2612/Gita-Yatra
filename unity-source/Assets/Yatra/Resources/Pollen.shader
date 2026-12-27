Shader "Yatra/Pollen" {
 SubShader {
 Tags {"RenderPipeline"="UniversalPipeline" "Queue"="Transparent" "RenderType"="Transparent"}
 Pass {
 Blend One One
 ZWrite Off
 Cull Off
 HLSLPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
 float3 _Hero;
 struct V {float4 pos:SV_POSITION;float2 uv:TEXCOORD0;half fade:TEXCOORD1;};
 V vert(float3 p:POSITION,float2 uv:TEXCOORD0){
 V v;
 float t=_Time.y*.56+p.z*3.24;
 float3 center=p+float3(sin(t*.7),.32*sin(t*1.22),.6*cos(t));
 center=_Hero+frac((center-_Hero)/float3(32,8,32)+.5)*float3(32,8,32)-float3(16,4,16);
 float dist=length(center-_Hero);
 v.fade=(1-smoothstep(9,16,dist))*(1-smoothstep(2.7,4.,abs(center.y-_Hero.y)))*smoothstep(1.,4.,length(center-_WorldSpaceCameraPos))*(.5+.48*sin(t*2));
 v.uv=uv;
 center+=(UNITY_MATRIX_V[0].xyz*uv.x+UNITY_MATRIX_V[1].xyz*uv.y)*.14;
 v.pos=TransformWorldToHClip(center);return v;
 }
 half4 frag(V i):SV_Target{
 float r=dot(i.uv,i.uv);
 return half4(float3(1,.87,.32)*i.fade*(2.6*exp(-r*74)+.39*exp(-r*4.8)),0);
 }
 ENDHLSL
 }
 }
}
