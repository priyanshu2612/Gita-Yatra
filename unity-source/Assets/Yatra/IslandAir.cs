using UnityEngine;
using static UnityEngine.Mathf;
using R=UnityEngine.Random;
public partial class IslandWorld {
 // Each quad carries a stable offset into the wind cycle. All motion runs on the GPU.
 void BreezeDetails(){
  var state=R.state;R.InitState(223);
  var uv=new System.Collections.Generic.List<Vector2>();
  void Billboard(Vector3 center,Color data){
   int k=points.Count;
   for(int i=0;i<4;i++){
    Add(center,data);uv.Add(new Vector2(i%2*2-1,i/2*2-1));
   }
   Quad(k,k+1,k+2,k+3);
  }
  for(int i=0;i<42;i++){
   var p=new Vector3(52+R.Range(-2f,2),.38f,36+R.Range(-.9f,.87f));
   if(i%3==0)p=new Vector3(52+R.Range(-1.4f,1.4f),7.42f,40);
   Billboard(p,new Color(0,R.value,R.value,1));
  }
  for(int i=0;i<10;i++){
   var p=new Vector3(-6+R.Range(-1.41f,1.41f),R.Range(.51f,1.26f),-4+R.Range(-1.21f,1.21f));
   Billboard(p,new Color(1,R.value,R.value,1));
  }
  for(int i=0;i<17;i++){
   float a=i*2.4f;
   var p=new Vector3(73*Sin(a),R.Range(17f,29f),73*Cos(a));
   for(int j=0;j<5;j++)Billboard(p+new Vector3(j*1.54f,j*.28f,R.Range(1,5)),new Color(2,R.value,a,1));
  }
  var fx=Flush("Salt air",0);
  var mesh=fx.GetComponent<MeshFilter>().sharedMesh;
  mesh.SetUVs(0,uv);mesh.bounds=new Bounds(Vector3.zero,Vector3.one*320);
  var renderer=fx.GetComponent<MeshRenderer>();
  renderer.sharedMaterial=new Material(Resources.Load<Shader>("Breeze"));
  renderer.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
  R.state=state;
 }
}
