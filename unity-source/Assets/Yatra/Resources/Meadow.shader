Shader "Yatra/Meadow" {
Properties { _Mode("Wind or water",Float)=0
 _Field("Terrain and canopy",2D)="white"{}
 _Brush("Grass silhouettes",2D)="white"{}
 }
SubShader {
 Tags { "RenderPipeline"="UniversalPipeline" }
 Pass {
 Cull Off
 HLSLPROGRAM
 #pragma target 3.5
 #pragma vertex vert
 #pragma fragment frag
 #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
 #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
 #pragma multi_compile_fog
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
 #include "Paint.hlsl"
 #include "Water.hlsl"
 float _Mode;

 sampler2D _Field, _Brush;
 float breeze(float2 p){
 return sin(dot(p,float2(.68,.36))-_Time.y*2.17+.6*sin(p.y*.71))*.7+
 .3*sin(dot(p,float2(.32,-.23))-_Time.y*1.56);
 }
 struct V {float4 pos:SV_POSITION;float3 world:TEXCOORD0;float3 normal:TEXCOORD1;half4 col:COLOR;float fog:TEXCOORD2;float2 brush:TEXCOORD3;};
 V vert(float3 p:POSITION,float3 n:NORMAL,half4 c:COLOR){
 V v;v.brush=0;
 float3 w=TransformObjectToWorld(p);
 if(_Mode==4){
 float span=lerp(26.,78.,c.b);
 w.xz=_Hero.xz+(frac((p.xz-_Hero.xz)/span+.5)-.5)*span;
 float4 f=tex2Dlod(_Field,float4((w.xz*2+320.5)/641,0,0));
 float range=distance(w.xz,_Hero.xz);
 float lod=lerp(1.-smoothstep(6.,13.,range),smoothstep(4.,11.,range)*(1.-smoothstep(16.,39.,range)),c.b);
 float h=smoothstep(.12,.95,f.y)*lod;
 float gust=breeze(w.xz);
 float light=noise2(w.xz*.29)+.14*gust+.29*(rand2(p.xz)-.5);
 float2 right=normalize(UNITY_MATRIX_V[0].xz+float2(.0001,0));
 // Fit each edge to the slope and bury the base to hide seams between clumps.
 float ground=tex2Dlod(_Field,float4(((w.xz+right*c.x*h)*2+320.5)/641,0,0)).x;
 float slope=abs(ground-f.x);

 w.y=ground+p.y*h*(.72+.73*f.z)-lerp(.095+slope*.44,.035,c.a);
 w.xz+=right*c.x*h+float2(.114*gust+.028,.034*gust)*c.a*h;
 n=float3(0,1,0);
 v.brush=float2(c.g,c.a);
 c=half4(lerp(float3(.01,.087,.039),float3(.54,.83,.104),saturate(.11+.47*light+.41*c.a)),1);

 }
 float wave=sin(w.x*1.8+w.z*.8+_Time.y*2)+.42*sin(w.z*3-_Time.y*3);
 if(_Mode==1){
 float petal=step(.95,c.a);
 if(c.a>.55&&c.a<.85)w.x+=wave*c.a*.096;
 if(petal>.5&&c.r>.89&&c.b>.06)w.x+=.025*breeze(w.xz);
 }
 if(_Mode==2)w.y+=.048*wave+.19*sin(length(w.xz)*.68+_Time.y*1.64)*smoothstep(97.,120.,length(w.xz))+.042*sin(w.z*.79+w.x*.43-_Time.y*1.2);
 if(_Mode==3)w.x+=.042*sin(w.y*2.1+_Time.y*6.2+w.x*2.);
 v.world=w;v.pos=TransformWorldToHClip(w);v.normal=TransformObjectToWorldNormal(n);v.col=c;v.fog=ComputeFogFactor(v.pos.z);return v;
 }
 float hash21(float2 q){return rand2(floor(q));}
 half4 frag(V v):SV_Target{
 float3 p=v.world;

 if(_Mode==4)clip(tex2D(_Brush,v.brush).r-.39);
 float dist=distance(p,_WorldSpaceCameraPos);
 float4 field=tex2D(_Field,(p.xz*2+320.5)/641);
 float canopy=field.a;
 float drift=noise2(p.xz*.047+float2(_Time.y*.023,0));
 float clouds=smoothstep(.14,.59,drift);
 float2 feet=(p.xz-_Hero.xz)*float2(2.85,4.1);
 float foot=1-.68*exp(-dot(feet,feet))*saturate(1-abs(p.y-_Hero.y)*2);
 Light sun=GetMainLight(TransformWorldToShadowCoord(p));
 float l=saturate(dot(normalize(v.normal),sun.direction)*.65+.35)*sun.shadowAttenuation;
 float3 rgb=v.col.rgb*(SampleSH(float3(0,1,0))*.57+sun.color*(.18+.78*l));
 float2 st=p.xz+p.y*float2(.44,.85);
 float fleck=hash21(st*28)*.15+hash21(st*11)*.12+hash21(st*4)*.09;
 if(_Mode==0||_Mode==4){
 // Broaden canopy penumbrae, retaining crisp contact shadows near Hanuman.
 float visibility=sun.shadowAttenuation;
 #if defined(_MAIN_LIGHT_SHADOWS) || defined(_MAIN_LIGHT_SHADOWS_CASCADE)
 if(dist<49){
 float radius=.32*smoothstep(1.,3.,distance(p.xz,_Hero.xz));
 float3 offset=float3(radius,0,0);
 float blur=MainLightRealtimeShadow(TransformWorldToShadowCoord(p+offset))+
 MainLightRealtimeShadow(TransformWorldToShadowCoord(p-offset))+
 MainLightRealtimeShadow(TransformWorldToShadowCoord(p+offset.zyx))+
 MainLightRealtimeShadow(TransformWorldToShadowCoord(p-offset.zyx));
 visibility=lerp(visibility,blur*.25,.65);
 }
 #endif
 float sunlit=smoothstep(.05,1.,visibility)*lerp(.53,1.,clouds);
 float lace=fb(p.xz*.95+float2(.034*_Time.y,0));
 float openings=smoothstep(.47,.73,lace)*(1-canopy);
 float lightPool=saturate((lerp(.13,1.,canopy)+.44*openings)*sunlit+.09*openings);
 float grain=fb(p.xz*float2(.56,1.3));
 if(_Mode==0){
 float grit=fb(p.xz*5.2+p.y);
 float strata=fb(float2(p.x+p.z,p.y*5.6+grain));
 rgb*=.61+grain*.35+fleck*.44+grit*.28;
 rgb*=lerp(.69+.56*strata,1.,smoothstep(.24,.9,v.normal.y));
 rgb+=float3(.105,.094,.068)*smoothstep(.81,.95,grit)*smoothstep(.25,.93,sunlit);
 float gravel=noise2((p.xz+.063*grain)*21);
 float pebbles=smoothstep(.74,.9,gravel)*smoothstep(.38,.67,grit);
 rgb*=.73+.46*grit+.12*gravel;
 rgb+=pebbles*float3(.14,.115,.08);
 rgb*=lerp(float3(.42,.59,.74),float3(1.14,1.09,.93),lightPool);
 }
 float turf=_Mode==4?1:saturate(field.y*1.5)*saturate(1-abs(field.x-p.y)*2);
 float3 shadow=lerp(float3(.012,.059,.076),float3(.061,.25,.135),grain*grain);
 if(_Mode==4)shadow*=.7+.7*v.brush.y;
 float3 sunny=v.col.rgb*lerp(sun.color,float3(.91,1.08,1.),.65)*(.92+.21*grain)*lerp(.8,1.,saturate(v.normal.y));
 float patch=fb(p.xz*float2(.23,.34)+.08*breeze(p.xz));
 sunny*=lerp(float3(.56,.84,.84),float3(1.31,1.12,.74),smoothstep(.25,.77,patch));
 float3 meadow=lerp(shadow,sunny,lightPool);
 if(_Mode==0){
  float moisture=1-smoothstep(-1.13,-.54,p.y);
  float coast=smoothstep(98,119,length(p.xz));
  rgb=lerp(rgb,lerp(float3(.98,.818,.54),float3(.53,.427,.288),moisture)*(.79+.33*grain+.17*fleck),coast);
  float trail=1-saturate(field.y*1.8);
  float edging=fb(p.xz*3.72+grain);
  turf=lerp(turf,smoothstep(.12,.85,turf+.54*(edging-.5)),smoothstep(.02,.21,turf));
  rgb*=1-.21*trail*smoothstep(.66,.9,edging);
 }
 meadow+=float3(.09,.105,.036)*smoothstep(.62,.86,grain)*sunlit;
 meadow*=.85+.20*grain+.065*breeze(p.xz);
 rgb=lerp(rgb*lerp(.56,1.,canopy),meadow,turf)*foot;
 }
 if(_Mode==1){
 rgb*=.77+fleck*1.26;
 if(v.col.a>.55&&v.col.a<.85){
 float a=fb(p.xy*6+float2(p.z*4,-p.z*5));
 clip(a-.39);
 float b=.58*dot(normalize(v.normal),sun.direction)+.86*(a-.5)+.42*(fb(p.xy*1.6+p.z)-.38);
 float cluster=fb(p.xz*1.44+p.y*.87);
 float broad=fb(p.xz*.64+p.y*.36);
 float k=.78*b+.72*(cluster-.5)+.52*(v.col.g-.5)+.21*(a-.5)+.78*(broad-.45);
 if(v.col.a>.79)k+=.035;
 k+=.16*(fb(p.xz*6.4+p.y)-.5);
 rgb=lerp(float3(.007,.07,.11),float3(.012,.155,.134),smoothstep(-.5,-.26,k));
 rgb=lerp(rgb,float3(.032,.304,.124),smoothstep(-.16,.18,k));
 rgb=lerp(rgb,float3(.184,.526,.115),smoothstep(.31,.66,k));
 rgb=lerp(rgb,float3(.64,.816,.16),smoothstep(.72,1.17,k));
 float variation=fb(p.xz*.29+p.y*.16);
 rgb*=lerp(float3(.44,.66,1.16),float3(1.16,1.02,.67),variation);
 rgb*=.52+.48*sun.shadowAttenuation;
 rgb*=.68+.42*a+.27*cluster;
 rgb+=float3(.09,.115,.026)*smoothstep(.58,.82,a)*saturate(k+.19);
 }
 else if(v.col.a<.3&&v.col.r>v.col.g){
 float2 barkUV=float2((p.x+p.z*.83)*4.8,p.y*.73);
 float ridges=fb(barkUV+float2(.76*noise2(p.zy*.81),0));
 float grain=fb(barkUV*3.45+ridges);
 float value=saturate(l*.83+.51*(ridges-.4)+.29*(grain-.44));
 rgb=lerp(float3(.032,.021,.026),float3(.39,.168,.077),value);
 rgb*=.69+.36*smoothstep(.23,.52,grain)+.18*fleck;
 rgb+=float3(.056,.022,.007)*smoothstep(.5,.78,ridges);
 rgb*=.71+.28*smoothstep(0.,2.1,p.y-field.x);
 float moss=(1-step(.01,v.col.a))*smoothstep(.48,.74,ridges)*saturate(1.2-(p.y-field.x)*.81);
 rgb=lerp(rgb,float3(.085,.192,.047)*(.55+l),moss);
 }
 }

 if(_Mode==2)rgb=lagoon(p,dist,field.x,sun.shadowAttenuation);
 if(_Mode==3)rgb=cascade(p,v.col.rgb,dist);
 float haze=1-exp(-max(0.,dist-8.)*.0082*exp(-max(0.,p.y)*.026));
 if(_Mode==2)haze*=.43;
 float facing=saturate(dot(normalize(p-_WorldSpaceCameraPos),sun.direction));
 float3 air=lerp(float3(.24,.535,.67),float3(.99,.91,.66),facing*facing);
 float veil=exp(-max(p.y,0.)*.17)*smoothstep(12.,68.,dist);
 air+=float3(.19,.16,.095)*veil;
 float3 lit=atmosphere(lerp(rgb,air,haze));
 float rim=pow(facing,7.)*smoothstep(3.,34.,dist);
 lit+=float3(.17,.117,.045)*rim*(1-saturate(_DayPhase));
 if(_Mode==1)lit+=saturate(_DayPhase)*float3(.2,.091,.022)*exp(-dot(p.xz,p.xz)*.037);
 return half4(lit,1);
 }
 ENDHLSL
 }
 UsePass "Universal Render Pipeline/Lit/ShadowCaster"
}
}
