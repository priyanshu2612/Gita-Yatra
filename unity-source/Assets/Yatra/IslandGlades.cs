using UnityEngine;
using static UnityEngine.Mathf;
using R=UnityEngine.Random;

public partial class IslandWorld {
 // Group detail by region and use a separate seed so paths and landmarks stay fixed.
 void Glades(){
  var saved=R.state;R.InitState(506);
  for(int side=-1;side<=1;side+=2){
   for(int j=0;j<46;j++){
    float z=R.Range(15.5f,36);
    float x=StairsX(z)+side*R.Range(2.68f,5.8f);
    var p=new Vector3(x,Height(x,z),z);
    if(j%4==0)Shelf(x,z,R.Range(.5f,1.07f),.77f);
    Tree(p,R.Range(.31f,.75f),false,4);
    Blossom(p,R.Range(.43f,.81f),j%3==0?C("ffa726"):C("ffe7c8"));
   }
   Flush("Mandir • garden border",1);
  }
  for(int j=0;j<36;j++){
   float t=j*2.4f;
   var p=new Vector3(-31+Cos(t)*R.Range(7.2f,10),0,38+Sin(t)*7.6f);
   p.y=Height(p.x,p.z);
   if(p.y<0||Path(p.x,p.z)<3)continue;
   Shelf(p.x,p.z,1.48f,.85f);
   Tree(p,j%4==0?.85f:.55f,false,j%4==0?0:4);
  }
  for(int j=0;j<39;j++){
   float t=j*2.4f;
   var p=new Vector3(-31+Cos(t)*R.Range(10.4f,14),0,38+Sin(t)*6.6f);
   if(Abs(p.x+31)<3)continue;
   Shelf(p.x,p.z,R.Range(1.1f,3.2f),R.Range(1.2f,3.3f));
  }
  Flush("Ravine • fern banks",1);
  for(int i=0;i<15;i++){
   float t=i*2.4f;
   var p=new Vector3(Cos(t)*7.5f,0,Sin(t)*7.5f);
   if(Path(p.x,p.z)<2.35f)continue;
   Blossom(p,.57f,i%3==0?C("ffb21b"):C("fffaf1"));
   Blossom(p+Vector3.right*.7f,.31f,C("ffeedd"));
  }
  // Fallen marigold petals and pale gravel between exposed banyan roots.
  for(int i=0;i<860;i++){
   var q=R.insideUnitCircle*11;
   if(q.magnitude<1.24f||Path(q.x,q.y)>1.48f)continue;
   var p=new Vector3(q.x,Height(q.x,q.y)+.013f,q.y);
   var d=Quaternion.Euler(0,360*R.value,0)*Vector3.right*R.Range(.014f,.06f);
   var v=Vector3.Cross(d,Vector3.up)*.57f;
   Color c=q.magnitude<4&&i%2==0?C("ffad16"):Color.Lerp(C("b29268"),C("ffe7b1"),R.value);
   c.a=0.4f;
   Face(p-v,p+d+Vector3.up*.008f,p-d+Vector3.up*.008f,p+v,c);
  }
  Flush("Banyan • fallen petals",1);
  for(int k=0;k<2;k++){
   var p=k==0?new Vector3(-49,1.42f,-25):new Vector3(-21,0,-14);
   for(int j=0;j<26;j++){
    float a=j*2.4f;
    float r=k==0?13.6f:6.4f;
    var v=p+new Vector3(Sin(a),0,Cos(a))*r;
    if(Path(v.x,v.z)<2.56f||Flooded(v.x,v.z))continue;
    v.y=Height(v.x,v.z);
    Tree(v,R.Range(.51f,.84f),false,j%5==0?0:4);
    Blossom(v,.8f,j%2==0?C("ff867d"):C("ffcd34"));
   }
   if(points.Count>0)Flush("Orchard • hollyhocks",1);
  }
  R.state=saved;
 }
 void Blossom(Vector3 p,float radius,Color color){
  for(int j=0;j<23;j++){
   var d=R.insideUnitCircle*radius;
   var foot=p+new Vector3(d.x,0,d.y);
   foot.y=Height(foot.x,foot.z);
   var tip=foot+Vector3.up*R.Range(.52f,1.25f)*radius;
   var stalk=C("517425");stalk.a=0;
   Branch(foot,tip,.013f,.008f,stalk);
   var frame=Quaternion.Euler(R.Range(-41,41),360*R.value,R.Range(-44,44));
   for(int k=0;k<6;k++){
    var outwards=frame*Quaternion.Euler(0,k*60,0)*Vector3.right*.107f;
    var across=Vector3.Cross(outwards,Vector3.up)*.36f;
    var mid=tip+outwards*.59f+Vector3.up*.011f;
    int start=points.Count;
    Add(tip,C("ff990a"));Add(mid-across,color);Add(mid+across,color);
    Add(tip+outwards+Vector3.up*.042f,color);Quad(start,start+1,start+2,start+3);
   }
  }
 }
}
