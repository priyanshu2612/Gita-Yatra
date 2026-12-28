using UnityEngine;
using static UnityEngine.Mathf;
using R=UnityEngine.Random;

public partial class IslandWorld {
 void Palm(Vector3 p,float size,Vector3 lean){
  var prev=p-Vector3.up*.48f;
  if(home && p.magnitude<150)trunks.AddRange(new[]{p.x,p.y,-p.z,.044f*size});
  var wood=C("85613f");wood.a=.21f; // reserved rigid bark range, including segment tint
  for(int k=1;k<=16;k++){
   float t=k/16f;
   var next=p+size*(t*Vector3.up+lean*(t*(2-t)));
   Branch(prev,next,size*(.048f-.029f*t),size*(.042f-.026f*t),wood*R.Range(.66f,1.14f));
   prev=next;
  }
  for(int j=0;j<14;j++){
   float a=j*2.4f;
   var d=new Vector3(Sin(a),0,Cos(a));
   var across=Vector3.Cross(Vector3.up,d);
   float reach=size*R.Range(.43f,.69f),drop=j*.049f;
   Vector3 Spine(float t)=>prev+reach*(t*d+Vector3.up*(.81f*t-t*t*(.53f+drop)));
   var tint=Color.Lerp(C("99c944"),C("135935"),j/14f);
   for(int k=0;k<12;k++){
    float t=k/12f;
    var root=Spine(t);
    var next=Spine((k+1)/12f);
    float w=reach*(.048f+.107f*Sin(t*PI));
    for(int side=-1;side<=1;side+=2){
     var tip=(side*across+d*.82f-Vector3.up*.44f)*w;
     Face(root,next,root+tip,next+tip*.79f,tint*R.Range(.81f,1.1f));
    }
   }
  }
 }
 void CoastalDetails(){
  var saved=R.state;R.InitState(2004);
  for(int i=0;i<16;i++){
   float angle=i*2.4f+.38f;
   var dir=new Vector3(Sin(angle),0,Cos(angle));
   var tangent=Vector3.Cross(dir,Vector3.up);
   var p=dir*(Coast(dir.x,dir.z)+R.Range(39f,73f));
   float size=R.Range(5.8f,12f);
   for(int j=-2;j<3;j++){
    var foot=p+tangent*(j*size*.68f);
    float h=size*(1.38f-.34f*Abs(j))*R.Range(.68f,1.42f);
    Reef(foot,size*.86f,h);
    for(int k=0;k<4;k++){
     float t=R.value*6.28f;
     var ledge=foot+new Vector3(Cos(t),0,Sin(t))*size*.25f+Vector3.up*(h*.84f-.48f);
     Tree(ledge,R.Range(.7f,1.26f),false,k==0?0:4);
    }
    for(int k=0;k<4;k++){
     var beach=foot-dir*size*R.Range(.68f,1.12f)+tangent*R.Range(-4f,4f);
     Reef(beach,size*.47f,R.Range(1.2f,4.6f));
     Tree(beach+Vector3.up*.93f,R.Range(.64f,1.42f),false,4);
    }
   }
   if(points.Count>0)Flush("Offshore • cloud cliffs",1);
  }
  for(int i=0;i<38;i++){
   float angle=i*2.4f+.38f;
   var dir=new Vector3(Sin(angle),0,Cos(angle));
   var tangent=Vector3.Cross(dir,Vector3.up);
   for(int j=0;j<3;j++){
    var v=dir*(Coast(dir.x,dir.z)-R.Range(14f,18f))+tangent*R.Range(-3.2f,3.2f);
    if(Path(v.x,v.z)<3.6f||Height(v.x,v.z)<-.1f)continue;
    v.y=Height(v.x,v.z);
    Palm(v,R.Range(3.2f,6.4f),dir*R.Range(.12f,.36f)+tangent*R.Range(-.23f,.23f));
    ShadeTree(v,.67f);
    Shelf(v.x+1,v.z,1,.61f);
   }
   if(points.Count>0)Flush("Coconut strand",1);
  }
  // Lakes meet their own banks above the open sea.
  void Basin(float x,float z,float a,float b,float y){
   int c=points.Count;
   Add(new(x,y,z),C("41cabe"));
   for(int j=0;j<=72;j++){
    float t=j*PI/36;
    Add(new(x+a*Cos(t),y,z+b*Sin(t)),C("58ddd1"));
    if(j>0){indices.Add(c);indices.Add(c+j+1);indices.Add(c+j);}
   }
  }
  Basin(-67,11,10,13.6f,.04f);
  Basin(-32,-58,9.6f,9.6f,home?.46f:.26f);
  for(int i=0;i<=140;i++){
   float x=75+i*.5f;
   float y=1.085f-3.42f*(x-75)/70;
   float z=-11-3.6f*Sin((x-75)*.157f)-.7f*Sin((x-75)*.32f);
   int k=points.Count;
   Add(new(x,y,z-2.7f),C("41cabe"));Add(new(x,y,z+2.7f),C("41cabe"));
   if(i>0)Quad(k-2,k-1,k,k+1);
  }
  Flush("Spring-fed lakes",2);
  if(home){R.state=saved;return;}
  Model("places",-32,-68,1,"Ghat");
  for(int j=0;j<24;j++){
   float t=j*2.4f,r=R.Range(.54f,.88f);
   bool lotus=j<13;
   float x=(lotus?-32:-67)+r*8*Cos(t),z=(lotus?-58:11)+r*(lotus?8:13)*Sin(t);
   var flower=Model("places",x,z,R.Range(.52f,.88f),"Lotus",0,j*121);
   flower.transform.position=new(x,lotus?.28f:.055f,z);
  }
  R.state=saved;
 }
 void Reef(Vector3 p,float w,float h){
  const int sides=14;
  int k=points.Count;
  for(int i=0;i<sides;i++){
   float a=i*2*PI/sides;
   var d=new Vector3(Cos(a),0,Sin(a))*w*R.Range(.72f,1.15f);
   float alt=R.Range(.68f,1.02f);
   for(int j=0;j<=7;j++){
    float f=j/7f;
    float radius=(1-f*.55f)*R.Range(.85f,1.12f);
    var stone=Color.Lerp(C("524c4d"),C("b3a588"),R.value);
    var tint=Color.Lerp(stone,C("679039"),SmoothStep(0,1,Clamp01((f-.56f+R.value*.25f)*3)));
    tint.a=1;
    Add(p+d*radius+Vector3.up*(f*(h*alt+2)-2),tint);
   }
   Add(p+Vector3.up*h,C("719739"));
   int m=k+i*9,n=k+((i+1)%sides)*9;
   for(int j=0;j<8;j++)Quad(m+j,m+j+1,n+j,n+j+1);
  }
 }
}
