Shader "Yatra/Azure" {
SubShader {
 Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
 Cull Off ZWrite Off
 Pass{
 HLSLPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
 #include "Paint.hlsl"
 struct V{float4 pos:SV_POSITION;float3 ray:TEXCOORD0;};
 V vert(float3 p:POSITION){V o;o.pos=TransformObjectToHClip(p);o.ray=p;return o;}
 half4 frag(V i):SV_Target {
 float3 d=normalize(i.ray);
 float y=max(d.y,0.);
 float glow=saturate(dot(d,normalize(float3(-.65,.55,.52))));
 float3 c=lerp(float3(.73,.903,.91),float3(.006,.415,.76),smoothstep(-.065,.29,y));
 c=lerp(c,float3(.012,.235,.577),smoothstep(.25,.75,y));
 // Planar cloud layers share the horizon without a longitude seam.
 float2 sky=d.xz/(y+.154);
 float2 uv=sky*1.32+float2(.012*_Time.y,0);
 float mass=fb(uv*.78);
 float wisps=fb(uv*3.3+mass);
 float fringe=noise2(uv*19.8+wisps);
 float edge=.83*mass+.17*wisps+.051*fringe-.548;
 float silver=smoothstep(.48,.76,fb(uv*.91+float2(.19,.11)));
 float3 shade=lerp(float3(.43,.667,.825),float3(.98,1,.952),smoothstep(-.013,.076,edge+silver*.035));
 shade+=float3(.12,.088,.034)*silver;
 c=lerp(c,shade,smoothstep(-.01,.014,edge)*smoothstep(.005,.102,y));
 float ridge=fb(d.xz*4.1)*.155+fb(d.xz*16)*.048-.03;
 float farRidge=fb(d.xz*6.3+13)*.22+fb(d.xz*19)*.043-.018;
 c=lerp(c,float3(.36,.665,.773),smoothstep(-.006,.005,farRidge-y)*smoothstep(.0,.05,y)*.68);
 c=lerp(c,float3(.208,.50,.606),smoothstep(-.006,.006,ridge-y)*smoothstep(.0,.06,y)*.57);
 c+=float3(.56,.356,.153)*pow(glow,12)+float3(.85,.75,.53)*pow(glow,230);
 float stars=step(.996,rand2(floor(sky*144)))*smoothstep(.05,.32,y);
 c=atmosphere(c)+saturate(_DayPhase)*(stars*.68+.78*pow(glow,470));
 return half4(c,1);
 }
 ENDHLSL
 }
}}
