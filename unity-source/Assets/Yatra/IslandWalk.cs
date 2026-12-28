using UnityEngine;
using UnityEngine.InputSystem;
using static UnityEngine.Mathf;
using System.Linq;
public class IslandWalk:MonoBehaviour {
 IslandWorld world;
 Camera cam;
 GameObject body;
 AnimationClip walk;
 Vector2 origin,last;
 Vector3 velocity,goal,focus;
 bool hold,onHero,consumed,travel,flying,sitting;
 float started,full,jump,vy,heading,pitch=7,zoom=6,phase,previous=-2,begin,dragYaw,gestureYaw;
 int nearest=-1;
 public void Setup(IslandWorld w,GameObject model){
 world=w;body=model;cam=Camera.main;focus=transform.position;
 walk=Resources.LoadAll<AnimationClip>("Walker").FirstOrDefault();
 foreach(var a in body.GetComponentsInChildren<Animator>())a.enabled=false;
 if(walk)walk.SampleAnimation(body,0);

 // Render the original glTF paint with an opaque pass shared by mobile and desktop.
 foreach(var skin in body.GetComponentsInChildren<SkinnedMeshRenderer>(true)){
 skin.updateWhenOffscreen=true;
 skin.localBounds=new Bounds(skin.localBounds.center,skin.localBounds.size+Vector3.one*2);
 skin.enabled=true;
 skin.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.On;
 var texture=skin.sharedMaterial.mainTexture;
 var shader=Resources.Load<Shader>("WalkerLit");
 if(texture && shader && shader.isSupported)
 skin.sharedMaterial=new Material(shader){mainTexture=texture};
 }
 body.transform.localScale=Vector3.one*1.4f;
 body.transform.localPosition=Vector3.zero;
 }
 void Tap(Vector2 p){
 if(onHero){
 travel=false;velocity=Vector3.zero;
 if(Time.time-previous<.34f&&jump<.01f&&!flying)vy=6;
 previous=Time.time;return;
 }
 if(Physics.Raycast(cam.ScreenPointToRay(p),out var hit,300)){
 goal=hit.point;travel=true;
 }}
 float targetZoom=6,span;
 bool ZoomGesture(){
 var touch=Touchscreen.current;
 if(touch!=null){
 Vector2 first=default;int count=0;
 foreach(var finger in touch.touches){
 if(!finger.press.isPressed)continue;
 if(++count==1){first=finger.position.ReadValue();continue;}
 float gap=Vector2.Distance(first,finger.position.ReadValue());
 if(gap>5 && span>5)targetZoom=Clamp(targetZoom*span/gap,3.5f,155);
 span=gap;hold=travel=false;consumed=true;return true;
 }
 if(span>0 && count!=0)return true;
 }
 span=0;
 if(Mouse.current!=null)targetZoom=Clamp(targetZoom*Exp(-Mouse.current.scroll.y.ReadValue()*.002f),3.5f,155);
 return false;
 }
 Mesh cloth;
 Vector3[] fabric;
 void Cape(){
 if(!cloth&&!flying)return;
 if(!cloth){
 var o=new GameObject("Wind • saffron silk");o.transform.SetParent(transform,false);
 cloth=new Mesh();cloth.MarkDynamic();
 o.AddComponent<MeshFilter>().sharedMesh=cloth;
 o.AddComponent<MeshRenderer>().sharedMaterial=new Material(Resources.Load<Shader>("Meadow"));
 fabric=new Vector3[13*17];var colors=new Color[fabric.Length];var tris=new int[12*16*6];int n=0;
 for(int i=0;i<fabric.Length;i++){
 int x=i%13,y=i/13;
 bool trim=x==0||x==12||y==15||y==0||Abs(x-6)+Abs(y-7)==3;
 colors[i]=trim?new Color(1,.58f,.056f):new Color(.74f,.056f,.013f);
 if(x*y==0)continue;
 tris[n++]=i-14;tris[n++]=i-1;tris[n++]=i;tris[n++]=i;tris[n++]=i-13;tris[n++]=i-14;
 }
 cloth.vertices=fabric;cloth.colors=colors;cloth.triangles=tris;
 }
 float length=flying?1:0;
 for(int i=0;i<fabric.Length;i++){
 float u=(i%13-6)/6f,v=(i/13)/16f;
 float wave=Sin(v*8-Time.time*5+u*.56f);
 fabric[i]=new Vector3(u*(.21f+.26f*v)+wave*v*.12f,.81f+.14f*v+v*.17f*wave+.034f*Cos(u*11+v*4),.46f-v*1.68f)*length;
 }
 cloth.vertices=fabric;cloth.RecalculateBounds();cloth.RecalculateNormals();
 }
 void Update(){
 float dt=Time.deltaTime;
 var pointer=Pointer.current;Vector2 input=default;
 if(!ZoomGesture()&&pointer!=null){
 var p=pointer.position.ReadValue();
 if(pointer.press.wasPressedThisFrame){
 hold=true;consumed=false;origin=last=p;started=Time.time;gestureYaw=heading;
 onHero=Vector2.Distance(p,cam.WorldToScreenPoint(transform.position+Vector3.up*.8f))<Screen.height*.14f;
 }
 if(hold&&sitting){
 dragYaw+=(p.x-last.x)*.23f;pitch=Clamp(pitch-(p.y-last.y)*.13f,6,53);last=p;
 }else if(hold){
 var delta=p-origin;
 if(delta.magnitude>10){consumed=true;travel=false;input=Vector2.ClampMagnitude(delta/(Screen.height*.16f),1);}
 if(!consumed&&onHero&&Time.time-started>.62f){flying=!flying;consumed=true;travel=false;vy=0;}
 }
 if(pointer.press.wasReleasedThisFrame){
 if(hold&&!consumed&&!sitting&&p.y>Screen.height*.15f)Tap(p);
 hold=false;
 }
 }
 var kb=Keyboard.current;
 if(kb!=null&&!sitting){
 var keys=new Vector2(kb.dKey.ReadValue()-kb.aKey.ReadValue(),kb.wKey.ReadValue()-kb.sKey.ReadValue());
 if(keys.sqrMagnitude>0){if(!hold)gestureYaw=0;input=keys.normalized;travel=false;}
 if(kb.spaceKey.wasPressedThisFrame&&jump<=0)vy=6;
 }
 if(sitting){if(!hold)dragYaw+=dt*6;return;}
 full=input.magnitude>.92f?full+dt:0;
 var target=Quaternion.Euler(0,gestureYaw,0)*new Vector3(input.x,0,input.y);
 if(travel){
 target=goal-transform.position;target.y=0;
 if(target.magnitude<.32f){travel=false;target=default;}else target=target.normalized*.75f;
 }
 velocity=Vector3.MoveTowards(velocity,target*(full>=2?10:7),dt*21);
 var next=transform.position+velocity*dt;
 if(IslandWorld.Shore(next.x,next.z)<1||new Vector2(next.x,next.z).magnitude<1.6f){
 next=transform.position;travel=false;velocity=default;
 }
 if(velocity.magnitude>.1f){
 var rot=Quaternion.LookRotation(velocity);
 transform.rotation=Quaternion.Slerp(transform.rotation,rot,1-Exp(-12*dt));
 heading=SmoothDampAngle(heading,rot.eulerAngles.y,ref yawSpeed,.34f,150);
 phase+=dt*Clamp(velocity.magnitude/2.7f,.5f,2.25f);
 }
 if(flying)jump=MoveTowards(jump,7,dt*5);
 else {vy-=17*dt;jump=Max(0,jump+vy*dt);if(jump==0)vy=0;}
 float ground=IslandWorld.Floor(next.x,next.z);
 next.y=jump==0?ground:Lerp(transform.position.y,ground+jump,1-Exp(-23*dt));transform.position=next;
 if(walk)walk.SampleAnimation(body,Repeat(phase,walk.length));
 body.transform.localRotation=Quaternion.Euler(flying?48:Min(velocity.magnitude*.9f,7),0,Sin(Time.time*2)*1.1f);
 body.transform.localPosition=Vector3.up*(flying?.18f:-.012f);
 nearest=-1;
 for(int i=0;i<world.pads.Count;i++)if(Vector3.Distance(next,world.pads[i].position)<2.6f){nearest=i;break;}
 }
 float yawSpeed;
 float obstruction;
 Transform[] bones;
 void LateUpdate(){
 if(sitting){
 bones??=body.GetComponentsInChildren<Transform>();
 foreach(var bone in bones){
 if(bone.name.EndsWith("UpLeg"))bone.localRotation=Quaternion.Euler(-78,0,bone.name.StartsWith("Left")?35:-35);
 if(bone.name=="RightLeg"||bone.name=="LeftLeg")bone.localRotation=Quaternion.Euler(110,0,0);
 }
 body.transform.localPosition=Vector3.down*.09f;
 }
 Cape();
 zoom=Lerp(zoom,targetZoom,1-Exp(-9*Time.deltaTime));
 Shader.SetGlobalVector("_Hero",transform.position);
 focus=Vector3.Lerp(focus,transform.position,1-Exp(-12*Time.deltaTime));
 var rot=Quaternion.Euler(Lerp(pitch,67,InverseLerp(10,88,zoom)),heading+dragYaw,0);
 var center=focus+Vector3.up*(sitting?1.06f:Min(1.88f,zoom*.31f));
 var eye=center-rot*Vector3.forward*zoom;
 // Follow the rise of a ridge before it passes between the subject and lens.
 float lift=0;
 for(int i=1;i<=5;i++){
  float f=i*.2f;
  var sample=Vector3.Lerp(center,eye,f);
  lift=Max(lift,(IslandWorld.Floor(sample.x,sample.z)+.72f-sample.y)/f);
 }
 obstruction=Max(Min(lift,9),MoveTowards(obstruction,0,Time.deltaTime*6));
 eye.y+=obstruction;
 var sight=eye-center;
 if(Physics.SphereCast(center,.21f,sight.normalized,out var block,sight.magnitude)&&block.distance>1.4f)
 eye=center+sight.normalized*Max(1.4f,block.distance-.2f);
 cam.transform.position=eye;cam.transform.LookAt(center);
 }
 void OnGUI(){
 if(nearest<0)return;
 var site=world.plan.sites[nearest];float t=Time.time-begin;
 float scale=Screen.height/740f;GUI.matrix=Matrix4x4.Scale(new Vector3(scale,scale,1));
 float mid=Screen.width/scale*.5f;
 var style=new GUIStyle(GUI.skin.label){alignment=TextAnchor.MiddleCenter,fontSize=17,fontStyle=FontStyle.Bold,wordWrap=true};
 if(sitting){
 string msg=site.id=="sit-mandir"?"Ram   "+Min(108,1+(int)(t/2))+" / 108":t<10?site.name:site.lines[(int)((t-10)/5)%site.lines.Length];
 GUI.color=new Color(1,.97f,.85f,site.id=="sit-mandir"?1:Clamp01(Min(t%5,5-t%5)));
 GUI.Label(new Rect(mid-160,62,320,90),msg,style);
 }
 GUI.color=new Color(1,.75f,.32f);
 if(GUI.Button(new Rect(mid-126,653,252,48),sitting?"Finish   "+System.TimeSpan.FromSeconds(t).ToString(@"mm\:ss"):"Meditate · "+site.name)){
 sitting=!sitting;hold=travel=false;velocity=default;
 if(sitting){
 begin=Time.time;transform.position=world.pads[nearest].position+Vector3.up*.25f;
 heading=site.yaw*Rad2Deg;transform.rotation=Quaternion.Euler(0,heading,0);
 if(site.id=="sit-mandir"){world.quietTemple=true;world.flute.Pause();world.birds.Pause();}
 }else{
 PlayerPrefs.SetFloat("FocusSeconds",PlayerPrefs.GetFloat("FocusSeconds")+t);
 PlayerPrefs.SetInt(site.id,PlayerPrefs.GetInt(site.id)+1);PlayerPrefs.Save();
 world.quietTemple=false;if(!world.flute.mute)world.SetIslandSound(1);dragYaw=0;pitch=7;
 }
 }
 }
}
