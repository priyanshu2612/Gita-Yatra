Shader "Yatra/WalkerLit" {
 Properties { [MainTexture] _BaseMap("Character paint",2D)="white"{} }
 SubShader {
 Tags {"RenderPipeline"="UniversalPipeline" "RenderType"="Opaque"}
 Pass {
 Cull Off
 HLSLPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
 sampler2D _BaseMap;
 struct V {float4 pos:SV_POSITION; float2 uv:TEXCOORD0; float3 n:TEXCOORD1; float3 eye:TEXCOORD2;};
 V vert(float3 p:POSITION,float3 n:NORMAL,float2 uv:TEXCOORD0){
 V o; o.pos=TransformObjectToHClip(p);o.uv=uv;
 o.n=TransformObjectToWorldNormal(n);
 o.eye=GetWorldSpaceViewDir(TransformObjectToWorld(p));return o;
 }
 half4 frag(V i):SV_Target{
 float3 paint=tex2D(_BaseMap,i.uv).rgb;
 float3 n=normalize(i.n);
 Light key=GetMainLight();
 float lit=smoothstep(-.42,.76,dot(n,key.direction));
 float edge=1-saturate(dot(n,normalize(i.eye)));
 float3 fill=lerp(float3(.62,.46,.42),float3(.74,.84,1),n.y*.5+.5);
 float3 c=paint*(fill*.87+lit*float3(.51,.41,.24));
 return half4(c+edge*edge*lit*float3(.15,.10,.045),1);
 }
 ENDHLSL
 }
 UsePass "Universal Render Pipeline/Lit/ShadowCaster"
 }
}
