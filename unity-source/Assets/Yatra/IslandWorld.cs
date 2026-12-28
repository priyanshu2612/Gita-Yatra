using UnityEngine;
using System.IO;
using System.Collections.Generic;
using static UnityEngine.Mathf;
using R=UnityEngine.Random;

public partial class IslandWorld : MonoBehaviour {
 [System.Serializable] public class Site { public string id,name; public float x,z,yaw; public string[] lines; }
 [System.Serializable] public class Line { public float x,y,u,v; }
 [System.Serializable] public class Part { public string name,color; public int n,f; }
 [System.Serializable] public class Oak { public float x,y,z,s; }
 [System.Serializable] public class Plan { public Site[] sites; public Line[] lines; public Part[] meshes; public Oak[] trees; }
 public Plan plan;
 public List<Transform> pads=new();
 public Transform hero;
 public AudioSource flute,birds;
 readonly List<Vector3> points=new();
 readonly List<Color> colors=new();
 readonly List<int> indices=new();
 Material[] paint=new Material[5];
 static Color C(string hex){ColorUtility.TryParseHtmlString("#"+hex,out var c);return c.linear;}
 static float Hill(float x,float z,float r)=>SmoothStep(1,0,Clamp01(new Vector2(x,z).magnitude/r));
 static float Coast(float x,float z){
 float a=Atan2(x,z);
 return 126+20*Sin(a)*Sin(a)+3*Cos(4*a)+2*Sin(7*a)+1.3f*Cos(11*a);
 }
 public static float Shore(float x,float z)=>Coast(x,z)-Sqrt(x*x+z*z);
 static float[] heights;
 static float Height(float x,float z){
 float u=Clamp(x*2+320,0,640),v=Clamp(z*2+320,0,640);
 int i=Min((int)u,639),j=Min((int)v,639),k=i+641*j;
 return Lerp(Lerp(heights[k],heights[k+1],u-i),Lerp(heights[k+641],heights[k+642],u-i),v-j);
 }
 float Path(float x,float z){
 float d=Max(0,Sqrt(x*x+z*z)-3.7f-1.9f*(PerlinNoise(x*.35f+12,z*.33f+9)-.5f));
 foreach(var l in plan.lines){
 if(x<Min(l.x,l.u)-3||x>Max(l.x,l.u)+3||z<Min(l.y,l.v)-3||z>Max(l.y,l.v)+3)continue;
 float dx=l.u-l.x,dz=l.v-l.y,t=Clamp01(((x-l.x)*dx+(z-l.y)*dz)/Max(.001f,dx*dx+dz*dz));
 d=Min(d,new Vector2(x-l.x-dx*t,z-l.y-dz*t).magnitude);
 }return d;
 }
 void Add(Vector3 p,Color c){points.Add(p);colors.Add(c);}
 void Quad(int i,int j,int k,int l){indices.Add(i);indices.Add(j);indices.Add(k);indices.Add(k);indices.Add(j);indices.Add(l);}
 GameObject Flush(string title,int mode,bool ground=false){
 var o=new GameObject(title);o.transform.SetParent(transform);
 var mesh=new Mesh{name=title,indexFormat=UnityEngine.Rendering.IndexFormat.UInt32};
 mesh.SetVertices(points);mesh.SetColors(colors);mesh.SetTriangles(indices,0);mesh.RecalculateNormals();
 o.AddComponent<MeshFilter>().sharedMesh=mesh;o.AddComponent<MeshRenderer>().sharedMaterial=paint[mode];
 if(ground)o.AddComponent<MeshCollider>().sharedMesh=mesh;
 Register(o,title);
 points.Clear();indices.Clear();colors.Clear();return o;
 }
 // A brush of curved leaves. Mips merge individual strokes into soft distant tufts.
 Texture2D GrassBrush(){
 const int size=128;
 var mask=new Texture2D(size,size,TextureFormat.R8,true,true){wrapMode=TextureWrapMode.Clamp};
 var pixels=new byte[size*size];
 for(int j=0;j<size;j++)for(int i=0;i<size;i++){
 float x=(i+.5f)/size,y=(j+.5f)/size,coverage=0;
 for(int k=-3;k<=3;k++){
 float u=y/(.96f-.039f*Abs(k)+.066f*Sin(k*13.7f));
 if(u>=1)continue;
 float center=.5f+.106f*k+u*u*(.035f*k+.048f*Sin(4.2f*k+1));
 float width=.066f*Pow(1-u,.88f);
 coverage=Max(coverage,Clamp01((width-Abs(x-center))*48+.5f));
 }
 pixels[i+j*size]=(byte)(coverage*255);
 }
 mask.SetPixelData(pixels,0);mask.Apply(true,true);return mask;
 }
 readonly Color[] fieldData=new Color[641*641];
 void ShadeTree(Vector3 p,float scale){
 int cx=RoundToInt(p.x*2)+320,cz=RoundToInt(p.z*2)+320,r=CeilToInt(10*scale);
 for(int j=Max(0,cz-r);j<=Min(640,cz+r);j++)
 for(int i=Max(0,cx-r);i<=Min(640,cx+r);i++){
 float d=((i-cx)*(i-cx)+(j-cz)*(j-cz))/(scale*scale);
 fieldData[j*641+i].a*=1-.46f*Exp(-d*.073f)-.33f*Exp(-d*.94f);
 }
 }
 // Sculpt the shared height samples before building either render or collision tiles.
 void ShapeMeadow(){
 for(int j=20;j<621;j++)for(int i=20;i<621;i++){
 float x=(i-320)*.5f,z=(j-320)*.5f;
 float fade=Clamp01((Shore(x,z)-11)/9)*Clamp01((Path(x,z)-1.9f)/4);
 if(fade<=0||Abs(x+32)<3.6f&&Abs(z+68)<4.4f)continue;
 float Keep(float cx,float cz,float radius)=>Clamp01((new Vector2(x-cx,z-cz).magnitude-radius)/4);
 fade*=Keep(0,0,7)*Keep(-49,-25,15)*Keep(-21,-14,5)*Keep(18,16,5)*Keep(39,-34,5);
 fade*=Clamp01(Max(Abs(x)-15,Abs(z-53)-14)/6);
 fade*=Clamp01(Max(Abs(x-52)-35,Abs(z-60)-43)/5);
 int idx=j*641+i;
 if(heights[idx]<.05f||fade<=0)continue;
 float rolls=PerlinNoise(x*.073f+32,z*.073f+14)-.43f;
 float ripples=PerlinNoise(x*.24f+7,z*.19f+3)-.5f;
 heights[idx]+=SmoothStep(0,1,fade)*Max(-.34f,rolls*2.8f+.54f*ripples);
 }}
 bool Garden(float x,float z)=>Abs(x+49)<13&&Abs(z+23)<10;
 bool Flooded(float x,float z)=>Height(x,z)<-.68f||new Vector2((x+67)/9.5f,(z-11)/13).sqrMagnitude<1.03f||new Vector2(x+32,z+58).sqrMagnitude<81||(x>74&&Abs(z+11+3.6f*Sin((x-75)*.157f)+.7f*Sin((x-75)*.32f))<1.96f);
 void Land(){
 Color green=C("498737"),lime=C("aada43"),soil=C("ddbd8c"),sand=C("ffe1a3");
 var data=fieldData;
 for(int row=0;row<8;row++)for(int column=0;column<8;column++){
 for(int j=0;j<=80;j++)for(int i=0;i<=80;i++){
 float x=i*.5f-160+40*column,z=j*.5f-160+40*row,n=PerlinNoise(x*.7f,z*.7f);
 var c=Color.Lerp(green,lime,PerlinNoise(x*.09f,z*.09f));
 float trail=SmoothStep(0,1,Clamp01(1.81f-Path(x,z)+n*.76f+.62f*(PerlinNoise(x*.21f+11,z*.23f)-.5f)));
 c=Color.Lerp(c,soil,trail);
 data[(row*80+j)*641+column*80+i]=new Color(Height(x,z),(x>19&&x<90&&z>21)||Garden(x,z)||Flooded(x,z)||(Abs(x+32)<2.4f&&Abs(z+68)<3.2f)?0:Clamp01((Shore(x,z)-14)*.5f)*(1-trail),n,1);
 c=Color.Lerp(c,sand,Clamp01((16-Shore(x,z))*.34f+n*.35f));
 Add(new(x,Height(x,z),z),c*(.78f+.4f*n));
 int a=points.Count-1;if(i*j>0)Quad(a-82,a-1,a-81,a);
 }
 Flush("Island trails",0,true);
 }
 // One wind-blown clump per sample, wrapped around the player in the shader.
 var meadowSeed=R.state;
 for(int i=0;i<36000;i++){
 float x=R.Range(-13f,13f),z=R.Range(-13f,13f);
 float h=R.Range(.135f,.34f),w=R.Range(.095f,.175f);
 int k=points.Count;
 Add(new(x,0,z),new Color(-w,0,0,0));Add(new(x,0,z),new Color(w,1,0,0));
 Add(new(x,h,z),new Color(-w,0,0,1));Add(new(x,h,z),new Color(w,1,0,1));
 Quad(k,k+1,k+2,k+3);
 }
 var nextSeed=R.state;
 // A low-frequency second layer overlaps the foreground before it thins
 // into the painted ground. The blue channel selects the wrapping scale.
 R.state=meadowSeed;
 for(int i=0;i<17500;i++){
 float x=R.Range(-39f,39f),z=R.Range(-39f,39f);
 float h=R.Range(.21f,.44f),w=R.Range(.29f,.55f);
 int k=points.Count;
 Add(new(x,0,z),new Color(-w,0,1,0));Add(new(x,0,z),new Color(w,1,1,0));
 Add(new(x,h,z),new Color(-w,0,1,1));Add(new(x,h,z),new Color(w,1,1,1));
 Quad(k,k+1,k+2,k+3);
 }
 R.state=nextSeed;
 var blades=Flush("Living meadow",4);
 blades.GetComponent<MeshFilter>().sharedMesh.bounds=new Bounds(Vector3.zero,Vector3.one*400);
 blades.GetComponent<MeshRenderer>().shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
 for(int j=0;j<=288;j++)for(int i=0;i<=288;i++){
 float x=i*2.5f-360,z=j*2.5f-360;Add(new(x,home?-2.37f:-1.04f,z),Color.Lerp(C("28e3ce"),C("147caa"),-Shore(x,z)/40));
 int a=points.Count-1;if(i*j>0)Quad(a-290,a-1,a-289,a);
 }Flush("Lagoon",2);
 }
 void Mountain(){
 using var b=new BinaryReader(new MemoryStream(Resources.Load<TextAsset>("Spring").bytes));
 foreach(var m in plan.meshes){
 var c=C(m.color);
 for(int i=0;i<m.n;i++){
 float x=b.ReadInt16()/400f,y=b.ReadInt16()/400f,z=b.ReadInt16()/400f;
 float k=Clamp01((x+34)/10)*Clamp01((z+60)/7)*Clamp01((19-z)/2);
 Add(new(51+x,Lerp(Height(51+x,40-z)-.25f,y,k),40-z),c*(.82f+.32f*PerlinNoise(x+y,z)));
 }
 for(int i=0;i<m.f;i++){int a=b.ReadInt32(),v=b.ReadInt32(),w=b.ReadInt32();indices.Add(a);indices.Add(w);indices.Add(v);}
 Flush(m.name,m.name=="pool"?2:m.name=="fall"||m.name=="foam"?3:0,m.name is "trail" or "turf" or "granite" or "sand" or "cream");
 }}
 public static float Floor(float x,float z,float top=65){
 return Physics.Raycast(new(x,top,z),Vector3.down,out var hit,100)?hit.point.y:Height(x,z);
 }
 GameObject Model(string file,float x,float z,float size=1,string part=null,float dy=0,float yaw=180){
 var src=Resources.Load<GameObject>(file);
 if(part!=null)foreach(var r in src.GetComponentsInChildren<Renderer>())if(r.name==part){src=r.gameObject;break;}
 var o=Instantiate(src,new Vector3(x,Floor(x,z)+dy,z),Quaternion.Euler(0,yaw,0),transform);
 o.transform.localScale*=size;o.name=part??file;
 if(file=="places"||file=="ram-grove"||file=="seva-huts")FinishModel(o);
 return o;
 }
 void Start(){
 var old=R.state;R.InitState(108);
 plan=JsonUtility.FromJson<Plan>(Resources.Load<TextAsset>("Map").text);
 for(int i=0;i<5;i++){paint[i]=new Material(Resources.Load<Shader>("Meadow"));paint[i].SetFloat("_Mode",i);}
 heights=new float[641*641];
 System.Buffer.BlockCopy(Resources.Load<TextAsset>("Heights").bytes,0,heights,0,heights.Length*4);
 RenderSettings.skybox=new Material(Resources.Load<Shader>("Azure"));
 RenderSettings.fogColor=C("b5dfe4").gamma;
 RenderSettings.fog=false; // distance color is computed by Meadow
 RenderSettings.ambientMode=UnityEngine.Rendering.AmbientMode.Trilight;
 RenderSettings.ambientGroundColor=new Color(.37f,.32f,.26f);
 var pipeline=UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline as UnityEngine.Rendering.Universal.UniversalRenderPipelineAsset;
 if(pipeline && pipeline.renderScale<1){
 // Use the launcher's capped pixel ratio without a second mobile downscale.
 var runtime=Instantiate(pipeline);
 runtime.renderScale=1;
 QualitySettings.renderPipeline=runtime;
 }
 var sun=GameObject.Find("Directional Light").GetComponent<Light>();
 sun.intensity=1.26f;sun.shadowStrength=.83f;sun.color=new Color(1,.945f,.79f);
 sun.shadows=LightShadows.Soft;
 sun.transform.rotation=Quaternion.Euler(34,-52,0);
 RenderSettings.ambientSkyColor=new Color(.57f,.78f,.96f);
 RenderSettings.ambientEquatorColor=new Color(.54f,.69f,.73f);
 Camera.main.GetComponent<UnityEngine.Rendering.Universal.UniversalAdditionalCameraData>().renderPostProcessing=false;
 ShapeMeadow();JoinHome();Land();Mountain();Physics.SyncTransforms();
 if(!home){
 Model("ram-grove",0,53.5f,2.1f,null,.13f);
 Model("seva-huts",-49,-25);
 Model("book",8,-3,1.4f,null,1.55f);
 Crossings();Approach();Physics.SyncTransforms();
 Model("places",-21,-14,1,"Cottage");
 Model("places",18,16,1,"Library");
 Model("places",48,-95,1,"Observatory");
 Model("places",39,-34,1,"Sanctum");
 for(int i=0;i<20;i++)Model("places",-65+R.Range(-6f,6),43+R.Range(-7f,7),R.Range(.65f,1.3f),"Bamboo",0,i*55);
 Model("companions",-7,41,1,"Nandi");Model("companions",-7,41,1,"NandiHead",1.28f);
 Model("companions",7,41,1,"Ganesha");Model("companions",7,41,1,"GaneshaHead",1.65f);
 Model("companions",4,3,1,"Peacock");Model("companions",4,3,1,"PeacockHead",1.05f);Model("companions",4,3.5f,1,"Fan");
 }else{masonry=new Material(Resources.Load<Shader>("Artisan"));Approach();}
 Grove();RockGardens();Wildflowers();CoastalDetails();Glades();
#if UNITY_WEBGL && !UNITY_EDITOR
 if(home)YatraTrees(trunks.ToArray(),trunks.Count);
#endif
 var field=new Texture2D(641,641,TextureFormat.RGBAHalf,false,true){wrapMode=TextureWrapMode.Clamp};
 field.SetPixels(fieldData);field.Apply(false,true);
 foreach(var mat in paint)mat.SetTexture("_Field",field);
 paint[4].SetTexture("_Brush",GrassBrush());
 Pollen();BreezeDetails();
 if(!home)foreach(var s in plan.sites){
 var pad=Model("places",s.x,s.z,.86f,"Sanctum");pad.name=s.name;pads.Add(pad.transform);
 }
 R.state=old;
 hero=new GameObject("Hanuman").transform;hero.SetParent(transform);hero.position=new(-2,Floor(-2,-10),-10);
 hero.rotation=Quaternion.Euler(0,164,0);
 if(home){RefreshDistance();return;}
 var walker=Instantiate(Resources.Load<GameObject>("Walker"),hero);
 hero.gameObject.AddComponent<IslandWalk>().Setup(this,walker);
 flute=Music("flute",.19f);birds=Music("birds",.16f);
 RefreshDistance();
 }
 void Pollen(){
 var uv=new List<Vector2>();
 for(int i=0;i<260;i++){
 var p=new Vector3(R.Range(-16f,16f),R.Range(-4f,4f),R.Range(-16f,16f));
 int k=points.Count;
 for(int j=0;j<4;j++){
 points.Add(p);uv.Add(new Vector2((j%2)*2-1,(j/2)*2-1));
 }
 Quad(k,k+1,k+2,k+3);
 }
 var mesh=new Mesh{name="Sunlit pollen"};
 mesh.SetVertices(points);mesh.SetTriangles(indices,0);mesh.SetUVs(0,uv);
 mesh.bounds=new Bounds(Vector3.zero,Vector3.one*400);
 var o=new GameObject(mesh.name);o.transform.SetParent(transform);
 o.AddComponent<MeshFilter>().sharedMesh=mesh;
 var r=o.AddComponent<MeshRenderer>();r.sharedMaterial=new Material(Resources.Load<Shader>("Pollen"));
 r.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
 points.Clear();indices.Clear();
 }
 // Invoked by the web player after an explicit sound-button press.
 [UnityEngine.Scripting.Preserve]
 public void SetIslandSound(int enabledFlag){
  bool enabledSound=enabledFlag==1;
  foreach(var source in new[]{flute,birds}){
   if(!source)continue;
   source.mute=!enabledSound;
   if(!enabledSound)source.Pause();
   else if(!quietTemple&&!source.isPlaying)source.Play();
  }
 }
 public bool quietTemple;
 AudioSource Music(string name,float volume){
 var a=gameObject.AddComponent<AudioSource>();a.clip=Resources.Load<AudioClip>(name);a.loop=true;a.playOnAwake=false;a.volume=volume;a.mute=true;return a;

 }
 void Branch(Vector3 a,Vector3 b,float r,float end,Color c){
 var q=Quaternion.FromToRotation(Vector3.up,(b-a).normalized);
 int sides=r<.02f?3:8;
 for(int i=0;i<=sides;i++){
 var v=q*new Vector3(Cos(i*2*PI/sides),0,Sin(i*2*PI/sides));
 int k=points.Count;Add(a+v*r,c);Add(b+v*end,c*1.16f);
 if(i>0)Quad(k-2,k-1,k,k+1);
 }}
 class Wood {public Vector3[] v; public int[] f; public Color[] c;}
 Wood[] woods=new Wood[6];
 void LoadTrees(){
 using var b=new BinaryReader(new MemoryStream(Resources.Load<TextAsset>("Wood").bytes));
 for(int i=0;i<6;i++){
 int n=b.ReadInt32(),m=b.ReadInt32();
 var w=woods[i]=new Wood{v=new Vector3[n],f=new int[m],c=new Color[n]};
 for(int k=0;k<n;k++)w.v[k]=new(b.ReadSingle(),b.ReadSingle(),-b.ReadSingle());
 for(int k=0;k<m;k++)w.f[k]=b.ReadInt32();
 for(int k=0;k<n;k++){
 int hex=b.ReadInt32();float r=(hex>>16)/255f,g=((hex>>8)&255)/255f;
 w.c[k]=new Color(r,g,(hex&255)/255f,g>r?.72f:0);
 }
 }
 for(int i=0;i<5;i++)distant[i]=Silhouette(woods[i],i==4?.38f:.81f);
 }
 void Tree(Vector3 p,float s,bool main=false,int variant=-1){
 if(variant<0 && p.magnitude<153){ShadeTree(p,s);if(home)trunks.AddRange(new[]{p.x,p.y,-p.z,main?1.04f:.18f*s});}
 int id=variant>=0?variant:main?0:R.Range(0,4);
 bool offshore=p.magnitude>152;
 var w=(offshore||id==4&&s<.71f&&!main)?distant[id]:woods[id];var rot=Quaternion.Euler(0,R.value*360,0);
 if(!offshore&&!main&&variant<0)DistantTree(p,rot,s,id);
 int start=points.Count;
 float phase=p.x*.81f+p.z*.34f;
 float spread=main?1.17f:1.10f+.19f*Sin(phase);
 float lean=main?.025f:.115f*Sin(phase*3);
 for(int k=0;k<w.v.Length;k++){
 var v=w.v[k];var tint=w.c[k];
 float leaf=tint.a>.5f?1:0;
 float swell=PerlinNoise(31+v.x*1.37f+v.y*.47f,phase+v.z*1.41f)-.5f;
 float girth=1+leaf*(spread-1+.36f*swell);
 v.x=v.x*girth+lean*v.y+.12f*Sin(v.y*1.8f+phase);
 v.z=v.z*girth+.17f*Sin(v.y*1.23f+phase);
 v.y+=leaf*(swell*.59f+.19f*Sin(v.z+phase));
 if(leaf>0)tint.g=Clamp01(tint.g+.21f*swell+.13f*Sin(phase));
 Add(p+rot*v*s,tint);
 }
 for(int k=0;k<w.f.Length;k+=3){
 indices.Add(start+w.f[k]);indices.Add(start+w.f[k+2]);indices.Add(start+w.f[k+1]);
 }
 if(offshore)return;
 for(int k=0;k<w.v.Length;k+=main?1:5){
 if(w.c[k].a<.5f)continue;
 var center=points[start+k];float size=R.Range(.082f,.227f)*Min(s,1.38f);
 for(int j=0;j<(main?5:1);j++){
 var side=R.onUnitSphere*size*1.35f;
 var v=(Vector3.up*.53f+Vector3.Cross(side.normalized,Vector3.up)*.32f)*size;
 int m=points.Count;
 Color c=colors[start+k];c.a=.82f;
 Add(center-side,c);Add(center+v,c);Add(center-v,c);Add(center+side,c);Quad(m,m+1,m+2,m+3);
 }
 }
 if(id>=4)return;
 // Independent stream so extra branch detail cannot relocate other trees.
 var saved=R.state;R.InitState(RoundToInt(phase*1091)+219);
 var bark=new Color(.36f,.15f,.065f,0);
 for(int i=0;i<(main?12:4);i++){
 float angle=i*2.4f+phase;
 var radial=new Vector3(Cos(angle),0,Sin(angle));
 var across=Vector3.Cross(Vector3.up,radial);
 var root=p+radial*.36f*s;
 Branch(p+Vector3.up*.93f*s,root+Vector3.up*.22f*s,s*.17f,s*.24f,bark);
 Branch(root+Vector3.up*.22f*s,p+radial*R.Range(.72f,1.23f)*s-Vector3.up*.15f,s*.23f,s*.035f,bark);
 }
 // Find outer crown vertices and carry a fork into the foliage.
 for(int i=0;i<(main?16:4);i++){
 int k=R.Range(0,w.v.Length);
 if(w.c[k].a<.5f)continue;
 var tip=points[start+k];
 var joint=Vector3.Lerp(p,tip,.68f)-Vector3.up*.24f*s;
 var basePoint=p+Vector3.up*(tip.y-p.y)*.33f+rot*Vector3.right*(tip.y-p.y)*lean*.33f;
 Branch(basePoint,joint,s*.105f,s*.063f,bark);
 Branch(joint,tip,s*.072f,s*.022f,bark);
 var fork=joint+(tip-joint)*.68f+R.onUnitSphere*.42f*s;
 Branch(joint,fork,s*.042f,.009f*s,bark);
 Spray(fork,.54f*s,colors[start+k]);
 }
 for(int k=0;k<w.v.Length;k+=main?7:36){
 if(w.c[k].a>.5f)Spray(points[start+k],R.Range(.24f,.52f)*s,colors[start+k]);
 }
 // Low, lopsided boughs give the canopy a second silhouette below the crown.
 for(int j=0;j<(main?7:2);j++){
 float a=phase+j*2.41f;
 var ray=new Vector3(Cos(a),0,Sin(a));
 var elbow=p+(Vector3.up*(id==2?3.8f:1.8f)+ray*.87f)*s;
 var tip=elbow+(ray*R.Range(.72f,1.56f)+Vector3.up*R.Range(.43f,.91f))*s;
 Branch(p+Vector3.up*s*(id==2?2.9f:1.26f),elbow,.14f*s,.085f*s,bark);
 Branch(elbow,tip,.085f*s,.028f*s,bark);
 Tree(tip,s*R.Range(.68f,1.06f),false,4);
 }
 if(!main&&p.magnitude<80&&R.value<.59f){
 for(int i=0;i<3;i++){
 float x=p.x+R.Range(-1.2f,1.2f),z=p.z+R.Range(-1.2f,1.2f);
 if(Path(x,z)>2.3f&&Abs(Height(x,z)-p.y)<1.2f&&!Flooded(x,z))
 Tree(new(x,Height(x,z),z),R.Range(.38f,.94f),false,4);
 }
 }
 R.state=saved;
 }
 void Spray(Vector3 center,float radius,Color leaf){
 leaf.a=.82f;
 for(int i=0;i<8;i++){
 Vector3 dir=R.onUnitSphere;dir.y*=.68f;
 Vector3 p=center+dir*radius*.65f;
 Vector3 a=dir*radius*.63f,b=Vector3.Cross(dir,Vector3.up)*radius*.36f+Vector3.up*radius*.22f;
 int k=points.Count;
 Add(p-a,leaf);Add(p+b,leaf);Add(p-b,leaf);Add(p+a,leaf);
 Quad(k,k+1,k+2,k+3);
 }
 }
 // Tilted, fractured shelves with a narrower sunlit cap and buried footing.
 void Shelf(float x,float z,float radius,float height){
 const int sides=9;
 float spin=R.value*6.28f,tilt=R.Range(-.21f,.21f);
 var origin=new Vector3(x,Height(x,z)-.14f*height,z);
 var stone=Color.Lerp(C("465576"),C("998973"),R.value);
 int start=points.Count;
 for(int i=0;i<sides;i++){
 float a=spin+i*2*PI/sides;
 float r=radius*R.Range(.72f,1.15f);
 var rim=new Vector3(Cos(a)*r,0,Sin(a)*r*.64f);
 float y=height*(1+Cos(a)*tilt+R.Range(-.18f,.16f))+.48f*(Height(x+rim.x,z+rim.z)-origin.y);
 Add(origin+rim-Vector3.up*Max(radius,height),stone*.45f);
 Add(origin+rim*1.02f+Vector3.up*y*.34f,stone*.72f);
 Add(origin+rim*.78f+Vector3.up*y,stone*1.18f);
 Add(origin+rim*.53f+Vector3.up*(y*.65f+height*.4f),Color.Lerp(stone,C("91aa44"),.68f));
 }
 int center=points.Count;Add(origin+Vector3.up*height*1.1f,C("9cb458"));
 for(int i=0;i<sides;i++){
 int a=start+4*i,b=start+4*((i+1)%sides);
 for(int k=0;k<3;k++)Quad(a+k,a+k+1,b+k,b+k+1);
 indices.Add(a+3);indices.Add(center);indices.Add(b+3);
 }
 }
 void RockGardens(){
 var state=R.state;R.InitState(271);
 for(int row=-3;row<3;row++)for(int col=-3;col<3;col++){
 for(int i=0;i<13;i++){
 float x=(col+R.value)*42,z=(row+R.value)*42;
 if(Shore(x,z)<5||Flooded(x,z)||Path(x,z)<3||Height(x,z)<.1f||x>17&&z>17||Abs(x)<17&&z>34||Abs(x+49)<15&&Abs(z+25)<14)continue;
 float scale=R.Range(.32f,1.05f);
 for(int k=0;k<4;k++){
 float r=scale*(1-.21f*k);
 Shelf(x+k*scale*.73f,z+Sin(k)*scale,r,r*R.Range(.46f,1.1f));
 }
 }
 // Leave the climb clear and break up the smooth temple embankment.
 for(int side=-1;side<=1;side+=2)for(int i=0;i<48;i++){
 float x=side*R.Range(5.5f,24),z=R.Range(18,34);
 if(FloorToInt(x/42)!=col||FloorToInt(z/42)!=row||Path(x,z)<2.8f)continue;
 float r=R.Range(.86f,2.55f);Shelf(x,z,r,r*R.Range(.42f,.96f));
 Shelf(x+.84f*r,z-.37f*r,r*.49f,r*.32f);
 }
 if(points.Count>0)Flush("Mossy ledges",0,true);
 if(row==0&&(col==-1||col==0)){
 for(int i=0;i<32;i++){
 float x=(col==0?1:-1)*R.Range(5,22),z=R.Range(17,34);
 if(Path(x,z)<2.65f)continue;
 float size=R.Range(.48f,1.45f);
 Tree(new(x,Height(x,z),z),size,false,4);
 if(i%4==0)Tree(new(x,Height(x,z),z),size*.82f);
 }
 if(points.Count>0)Flush("Hill thickets",1);
 }
 }
 R.state=state;
 }

 // Small groups of wildflowers along the paths, leaving the clearing open.
 void Wildflowers(){
 var saved=R.state;R.InitState(870);
 for(int island=0;island<195;island++){
 float x=R.Range(-30f,30),z=R.Range(-30f,30);
 if(Path(x,z)>5)continue;
 for(int i=0;i<19;i++){
 var u=R.insideUnitCircle*2.1f;
 float a=x+u.x,b=z+u.y;
 if(Garden(a,b)||Flooded(a,b)||Path(a,b)<1.9f||a>19&&b>21)continue;
 var p=new Vector3(a,Height(a,b),b);
 var tip=p+new Vector3(R.Range(-.07f,.07f),R.Range(.21f,.39f),R.Range(-.05f,.05f));
 var stem=C("62933a");stem.a=0;
 Branch(p-Vector3.up*.06f,tip,.007f,.004f,stem);
 var tilt=Quaternion.Euler(R.Range(-27f,27),R.value*360,R.Range(-26f,26));
 float r=R.Range(.052f,.092f);
 var petal=C(island%9==0?"ffbb37":"fffef3");
 for(int j=0;j<6;j++){
 var dir=tilt*Quaternion.Euler(0,60*j,0)*Vector3.forward*r;
 var side=Vector3.Cross(dir,Vector3.up)*.32f;
 var end=tip+dir+Vector3.up*r*.33f;
 var mid=Vector3.Lerp(tip,end,.62f)-Vector3.up*.006f;
 int m=points.Count;
 Add(tip,C("ffb216"));Add(mid-side,petal);Add(mid+side,petal);Add(end,petal);Quad(m,m+1,m+2,m+3);
 }
 }}
 Flush("Pathside daisies",1);
 R.state=saved;
 }
 void Grove(){
 LoadTrees();
 Tree(new(0,Floor(0,0),0),2.35f,true);
 for(int i=0;i<26;i++){
 float a=i*2.4f;
 var d=new Vector3(Cos(a),0,Sin(a));
 var mid=d*R.Range(.8f,1.18f)+Vector3.up*R.Range(.18f,.48f);
 var end=d*R.Range(1.65f,3.15f)+Vector3.Cross(d,Vector3.up)*R.Range(-.7f,.7f);
 Color bark=new Color(.36f,.15f,.06f,0);
 Branch(Vector3.up*R.Range(1f,2.4f)+d*.42f,mid,.23f,.32f,bark);
 Branch(mid,end-Vector3.up*.08f,.32f,.04f,bark);
 }
 for(int k=0;k<2;k++){
 Vector3 last=default;
 for(int i=0;i<=144;i++){
 float a=i*PI/72;
 var p=new Vector3(Cos(a)*1.06f,2.65f+.46f*k+.25f*Cos(5*a+k),Sin(a)*1.06f);
 if(i>0){
 var marigold=i%12<8?C(i%2==0?"ff8016":"ffad12"):C("ffed94");
 Branch(last,p,.028f,.029f,C("ed8132"));
 Branch(p-Vector3.up*.076f,p,.043f,.096f,marigold);
 Branch(p,p+Vector3.up*.075f,.096f,.042f,marigold);
 if(k==0 && i%14==0){
 var end=p-Vector3.up*(.42f+.14f*Sin(i))+new Vector3(p.x,0,p.z)*.18f;
 Branch(p,end,.048f,.038f,C("ce3923"));
 Branch(end,end-Vector3.up*.1f,.04f,.083f,C("ffad1e"));
 }
 }
 last=p;
 }}
 for(int i=0;i<54;i++){
 float a=i*2.4f,r=R.Range(4.4f,8);
 float x=r*Cos(a),z=r*Sin(a);
 if(Path(x,z)<1.75f||i%4==0)continue;
 Tree(new(x,Height(x,z),z),R.Range(.25f,.57f),false,4);
 }
 Flush("Banyan",1);
 foreach(var t in plan.trees){Tree(new(t.x,t.y,t.z),t.s);if(points.Count>56000)Flush("Ridge",1);}
 Flush("Mountain forest",1);
 for(int j=-4;j<4;j++)for(int i=-4;i<4;i++){
 for(int k=0;k<350;k++){
 float x=(i+R.value)*32,z=(j+R.value)*32;
 if(Shore(x,z)<15||Garden(x,z)||Flooded(x,z)||Path(x,z)<1.58f||x>19&&x<90&&z>21||Abs(x)<20&&z>30&&z<72||Abs(x+49)<14&&Abs(z+25)<12)continue;
 Vector3 p=new(x,Height(x,z),z);
 if(k<8&&Path(x,z)>3.2f&&p.magnitude>11){Tree(p,R.Range(.65f,1.28f));continue;}
 Color c=C("678940");c.a=0;
 // Preserve the deterministic placement sequence of the original meadow.
 for(int a=0;a<3;a++)R.Range(.08f,.20f);
 if(k%2==0){
 var top=p+Vector3.up*(.26f+.12f*Sin(k*1.74f));
 Branch(p,top,.012f,.007f,c);
 for(int f=0;f<5;f++){
 var v=Quaternion.Euler(0,f*72,0)*Vector3.forward;
 var side=Vector3.Cross(v,Vector3.up)*.037f;
 int m=points.Count;var petal=C(k%5==0?"ffb523":"fff9e6");
 Add(top,C("ffbc20"));Add(top+v*.067f-side+Vector3.up*.026f,petal);Add(top+v*.067f+side+Vector3.up*.026f,petal);Add(top+v*.12f+Vector3.up*.05f,petal);Quad(m,m+1,m+2,m+3);
 }}
 }
 if(points.Count>0)Flush("Wind meadow",1);
 }
 }
}
