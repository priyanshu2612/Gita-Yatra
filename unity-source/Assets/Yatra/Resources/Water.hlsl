// Wind stretches the broad swell and the short wavelets in different directions.
float3 lagoon(float3 p,float dist,float ground,float visibility){
 float t=_Time.y;
 float2 q=p.xz;
 float2 dir=normalize(q+float2(.01,.01));
 float shore=p.y-ground;
 float swell=fb(q*.37+float2(.06*t,-.1*t));
 float2 bend=float2(swell,noise2(q*.84-.23*t))-.5;
 float2 wind=q*float2(1.06,3.4)+bend*1.13;
 float ripple=noise2(wind+float2(.38,-.74)*t);
 float wave=noise2(wind*1.76+float2(-.49,.47)*t);
 float foam=smoothstep(.65,.91,.55*ripple+.45*wave);
 float fresnel=pow(1-saturate(abs(normalize(p-_WorldSpaceCameraPos).y)),4);
 float deep=smoothstep(.18,3.95,shore+.65*swell);
 float3 jade=lerp(float3(.21,.84,.65),float3(.008,.49,.51),smoothstep(.08,1.48,shore));
 float3 col=lerp(jade,float3(.007,.17,.34),deep);
 float pond=1-smoothstep(97.,122.,length(q));
 col=lerp(col,float3(.012,.32,.33),.49*pond);
 col=lerp(col,float3(.245,.66,.79),fresnel*.36);
 col*=.72+.36*swell+.14*ripple;
 // Surging scalloped lace follows the contour of the actual bank.
 float front=shore-.21*(sin(t*1.43+swell*2)+1)-.13*bend.y;
 float lace=(1-smoothstep(.01,.11,abs(front)))*(.41+.56*ripple);
 lace+=.36*(1-smoothstep(.03,.22,abs(front-.21)))*smoothstep(.44,.8,wave);
 lace+=.46*(1-smoothstep(.01,.16,shore));
 col=lerp(col,float3(.89,.99,.94),saturate(lace)*(1-.68*pond));
 col+=float3(.16,.32,.24)*smoothstep(.69,.85,wave)*(1-deep)*ripple;
 float spark=foam*foam*(.12+1.19*swell)*smoothstep(.43,.72,swell);
 col+=spark*float3(.99,1.08,1.13)*(1-smoothstep(12,85,dist));
 // Intersect two moving swell trains for curling white caps and sky reflections.
 float crest=sin(dot(q,float2(.51,1.9))+t*2.08+3.2*swell+wave);
 float crossWave=sin(dot(q,float2(-.77,3.3))-t*2.61+2.1*ripple);
 float slope=.65*crest+.35*crossWave;
 float streak=smoothstep(.51,.91,slope)*smoothstep(.28,.72,wave);
 col=lerp(col,float3(.56,.94,1.),(.15+.33*fresnel)*smoothstep(-.21,.81,slope));
 col+=float3(.59,.77,.75)*streak*(1.-smoothstep(26.,102.,dist));
 col+=float3(.37,.52,.31)*smoothstep(.86,.99,1.-abs(ripple-wave)*4.)*(1.-deep)*.36;
 col*=.66+.34*visibility;
 return lerp(col,float3(.38,.71,.82),smoothstep(58,240,dist));
}
float3 cascade(float3 p,float3 paint,float dist){
 float time=_Time.y;
 float x=p.x+.19*p.z;
 float y=p.y;
 float scroll=y+time*5.8;
 float2 uv=float2(x*5.2+.33*sin(y*1.4+time),scroll*.78);
 float plume=fb(uv*float2(.57,.28));
 float filaments=noise2(uv*float2(3.5,1.12)+plume*1.3);
 float gust=fb(uv*float2(1.41,.6)+float2(0,time*1.33));
 float froth=smoothstep(.55,.78,.42*gust+.4*plume+.18*filaments);
 float3 col=lerp(float3(.043,.275,.412),float3(.42,.78,.94),smoothstep(.21,.76,plume+.32*(gust-.5)));
 col+=.33*filaments*plume;
 float mist=(1-smoothstep(.22,1.7,y))+(1-smoothstep(.12,.88,abs(y-7.6)));
 return lerp(col,float3(.875,.981,1.),saturate(1.7*froth+mist*.51+smoothstep(.46,.82,paint.r)));
}
