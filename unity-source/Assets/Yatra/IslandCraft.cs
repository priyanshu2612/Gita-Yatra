using UnityEngine;
using static UnityEngine.Mathf;
using R=UnityEngine.Random;

public partial class IslandWorld {
 Material masonry;
 readonly System.Collections.Generic.Dictionary<Material,Material> finishes=new();
 void FinishModel(GameObject model){
  if(!masonry)masonry=new Material(Resources.Load<Shader>("Artisan"));
  foreach(var r in model.GetComponentsInChildren<MeshRenderer>()){
   var source=r.sharedMaterial;
   if(source.mainTexture)continue;
   string key=source.name.Split('.')[0];
   if(model.name=="ram-grove"||model.name=="seva-huts")DetailRange(r,key);
   if(key=="pool"){r.sharedMaterial=paint[2]; continue;}
   int kind=key switch{
    "teak" or "bark" or "wood" or "Jetty" or "Bridge"=>1,
    "gold"=>2,"light"=>3,"flag"=>4,"straw" or "reed" or "flax"=>5,_=>0};
   if(finishes.TryGetValue(source,out var shared)){r.sharedMaterial=shared;continue;}
   var m=new Material(masonry){name=source.name};
   finishes.Add(source,m);
   m.SetColor("_Tint",source.color);
   m.SetFloat("_Finish",kind);
   r.sharedMaterial=m;
  }
 }
 void Face(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Color tint){
  int k=points.Count;
  Add(a,tint);Add(b,tint);Add(c,tint);Add(d,tint);
  Quad(k,k+1,k+2,k+3);
 }
 // Bevelled paving with an open underside buried into the hill.
 void Paver(Vector3 p,float w,float depth,float height,Color tint){
  float bevel=Min(.028f,Min(w,depth)*.12f);
  var side=Vector3.right*w*.5f; var along=Vector3.forward*depth*.5f;
  var x=side-Vector3.right*bevel;var z=along-Vector3.forward*bevel;
  Face(p-x-z,p-x+z,p+x-z,p+x+z,tint);
  Vector3 Corner(int i)=>i switch{0=>-side-along,1=>-side+along,2=>side+along,_=>side-along};
  for(int i=0;i<4;i++){
   var a=Corner(i);var b=Corner((i+1)%4);
   var u=p+a-Vector3.up*bevel;var v=p+b-Vector3.up*bevel;
   var off=Vector3.up*(height-bevel);
   Vector3 Rim(Vector3 c)=>p+new Vector3(Sign(c.x)*x.x,0,Sign(c.z)*z.z);
   Face(Rim(a),u,Rim(b),v,tint*1.08f);
   Face(u,u-off,v,v-off,tint*.76f);
  }
 }
 float StairsX(float z)=>z<23?-(z-14)*2/9:Min(0,-2+(z-23)*2/9);
 void Approach(){
  var saved=R.state; R.InitState(188);
  var bronze=C("a96828");var limestone=C("dbbd90");
  // Follow the original winding trail. Each landing uses the actual terrain grade.
  for(int i=0;i<92;i++){
   float z=15+i*.25f,x=StairsX(z);
   float y=Max(Height(x,z+.25f),Height(x,z))+.095f;
   float half=1.78f+.13f*Cos(i*.14f);
   int pieces=3+i%2;
   float left=-half;
   for(int j=1;j<=pieces;j++){
    float right=j==pieces?half:Lerp(-half,half,(float)j/pieces)+R.Range(-.15f,.15f);
    Paver(new(x+(left+right)/2,y,z),right-left-.008f,.263f,.94f,limestone*R.Range(.72f,1.1f));
    left=right;
   }
   for(int side=-1;side<=1;side+=2){
    var root=new Vector3(x+side*(half+.12f),y+.14f,z);
    Paver(root,.29f,.277f,1.13f,C("9f8165"));
    if(i%13!=2)continue;
    Paver(root+Vector3.up*.14f,.43f,.43f,.25f,limestone);
    Branch(root,root+Vector3.up*.82f,.113f,.076f,bronze);
    Paver(root+Vector3.up*.76f,.32f,.32f,.12f,bronze);
    Paver(root+Vector3.up*1.07f,.24f,.24f,.31f,new Color(2.9f,1.15f,.25f));
    Paver(root+Vector3.up*1.12f,.46f,.46f,.067f,bronze);
    Branch(root+Vector3.up*1.12f,root+Vector3.up*1.35f,.26f,.014f,C("74452f"));
   }
  }
  var steps=Flush("Mandir • sandstone ascent",0,true);
  steps.GetComponent<MeshRenderer>().sharedMaterial=masonry;
  // The imported mandir has seven risers between the tiled court and threshold.
  void Landing(float z,float width,float depth,float top){
   var floor=steps.AddComponent<BoxCollider>();
   floor.center=new Vector3(0,top-.1f,z);
   floor.size=new Vector3(width,.2f,depth);
  }
  Landing(39.66f,17,7.1f,21.145f);
  for(int j=0;j<7;j++)Landing(43.54f+j*.705f,5.8f,.71f,21.45f+j*.315f);
  Landing(49.73f,6,3.2f,23.34f);
  R.state=saved;
 }
 void Crossings(){
  var dock=Model("places",-91,91,1.8f,"Jetty",0,135);
  dock.transform.position=new(-91,-.15f,91);
  var deck=dock.AddComponent<BoxCollider>();
  deck.size=new(2.24f,.12f,8.44f);deck.center=Vector3.up*.028f;
  var boat=Model("places",-98,94,1,"Boat",0,135);
  boat.transform.position=new(-98,-1.25f,94);
  mooredBoat=boat.transform;
  var bridge=Model("places",-31,38,1,"Bridge");
  bridge.transform.position=new(-31,1.53f,38);
  // Follow the rope bridge's sag instead of an invisible flat floor.
  for(int i=0;i<28;i++){
   float z=-7+i*.5f;
   float Deck(float dz)=>1.61f-.92f*(1-Pow(dz/7,2));
   var a=new Vector3(-31,Deck(z),38+z);
   var b=new Vector3(-31,Deck(z+.5f),38+z+.5f);
   var s=Vector3.right*1.06f;
   Face(a-s,b-s,a+s,b+s,Color.white);
  }
  var path=Flush("Bridge • walking surface",0,true);
  path.GetComponent<MeshRenderer>().enabled=false;
 }
 Transform mooredBoat;
 void Update(){
  RefreshDistance();
  if(!mooredBoat)return;
  float t=Time.time;
  mooredBoat.position=new(-98,-1.25f+.053f*Sin(t*1.3f),94);
  mooredBoat.rotation=Quaternion.Euler(1.5f*Sin(t),135,2.3f*Sin(t*1.3f));
 }
}
