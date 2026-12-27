using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

public partial class IslandWorld {
 // Cluster crown vertices once per tree species. Keep trunks separate from the leaves.
 static Wood Silhouette(Wood full,float cell){
  var map=new Dictionary<Vector3Int,int>();
  var v=new List<Vector3>();var c=new List<Color>();var f=new List<int>();
  var remap=new int[full.v.Length];
  for(int i=0;i<full.v.Length;i++){
   var key=Vector3Int.RoundToInt(full.v[i]/cell);
   if(full.c[i].a<.5f)key=new Vector3Int(1000+i,0,0);
   if(!map.TryGetValue(key,out int j)){
    j=v.Count;map.Add(key,j);v.Add(full.v[i]);c.Add(full.c[i]);
   }
   remap[i]=j;
  }
  for(int k=0;k<full.f.Length;k+=3){
   int a=remap[full.f[k]],b=remap[full.f[k+1]],d=remap[full.f[k+2]];
   if(a==b||a==d||b==d)continue;
   f.Add(a);f.Add(b);f.Add(d);
  }
  return new Wood{v=v.ToArray(),c=c.ToArray(),f=f.ToArray()};
 }
 readonly Wood[] distant=new Wood[5];
 readonly List<Vector3> farPoints=new();
 readonly List<int> farIndices=new();
 readonly List<Color> farColors=new();
 void DistantTree(Vector3 p,Quaternion rot,float size,int id){
  var w=distant[id];int start=farPoints.Count;
  for(int i=0;i<w.v.Length;i++){
   farPoints.Add(p+rot*w.v[i]*size);
   farColors.Add(w.c[i]);
  }
  for(int i=0;i<w.f.Length;i+=3){
   farIndices.Add(start+w.f[i]);farIndices.Add(start+w.f[i+2]);farIndices.Add(start+w.f[i+1]);
  }
 }
 struct Tier{
  public MeshRenderer renderer;
  public MeshFilter filter;
  public Mesh near,far;
  public Bounds bounds;
  public float span,limit;
  public bool shadows;
 }
 readonly List<Tier> tiers=new();
 void Register(GameObject o,string title){
  var r=o.GetComponent<MeshRenderer>();var f=o.GetComponent<MeshFilter>();
  var t=new Tier{renderer=r,filter=f,near=f.sharedMesh,bounds=r.bounds,span=42,limit=310,shadows=true};
  if(farPoints.Count>0){
   if(title=="Wind meadow"||title=="Mountain forest"||title=="Ridge"){
    t.far=new Mesh{name=title+" • skyline",indexFormat=IndexFormat.UInt32};
    t.far.SetVertices(farPoints);t.far.SetColors(farColors);t.far.SetTriangles(farIndices,0);t.far.RecalculateNormals();
    t.span=26;
   }
   farPoints.Clear();farIndices.Clear();farColors.Clear();
  }
  if(title=="Island trails"){
   var tris=new List<int>(2400);
   for(int z=0;z<80;z+=4)for(int x=0;x<80;x+=4){
    int i=x+81*z;
    // Keep all edge samples at the transition to a finer tile.
    if(x==0||z==0||x==76||z==76){
     int center=i+164;
     for(int j=0;j<4;j++){
      void Edge(int a,int b){tris.Add(center);tris.Add(a);tris.Add(b);}
      Edge(i+j+1,i+j);Edge(i+j*81,i+(j+1)*81);
      Edge(i+324+j,i+325+j);Edge(i+85+j*81,i+4+j*81);
     }
    }else{
     tris.Add(i);tris.Add(i+324);tris.Add(i+4);tris.Add(i+4);tris.Add(i+324);tris.Add(i+328);
    }
   }
   t.far=new Mesh{name="Rolling hills"};
   var vertices=f.sharedMesh.vertices;var normals=f.sharedMesh.normals;var colors=f.sharedMesh.colors;
   var ids=new Dictionary<int,int>();
   var v=new List<Vector3>();var n=new List<Vector3>();var c=new List<Color>();
   for(int i=0;i<tris.Count;i++){
    int id=tris[i];
    if(!ids.TryGetValue(id,out int k)){
     k=v.Count;ids[id]=k;v.Add(vertices[id]);n.Add(normals[id]);c.Add(colors[id]);
    }
    tris[i]=k;
   }
   t.far.SetVertices(v);t.far.SetNormals(n);t.far.SetColors(c);t.far.SetTriangles(tris,0);
   t.span=40;
  }
  switch(title){
   case "Lagoon":case "Spring-fed lakes":case "Living meadow":case "pool":case "fall":case "Bridge • walking surface":
    r.shadowCastingMode=ShadowCastingMode.Off;return;
   case "foam":t.limit=39;t.shadows=false;break;
   case "sun":case "buds":case "rose":case "ivory":case "herb":case "leaf":case "lime":t.limit=65;t.shadows=false;break;
   case "fern":case "olive":t.limit=76;t.shadows=false;break;
   case "shale":case "granite":case "basalt":case "turf":t.shadows=false;break;
   case "Pathside daisies":case "Banyan • fallen petals":case "Orchard • hollyhocks":t.limit=36;t.shadows=false;break;
   case "Mandir • garden border":case "Hill thickets":t.limit=64;break;
   case "Coconut strand":case "Offshore • cloud cliffs":t.shadows=false;break;
  }
  tiers.Add(t);
 }
 void DetailRange(MeshRenderer r,string key){
  if(key=="flag")return;
  bool petals=key is "buds" or "ivory" or "lime" or "sun" or "shade" or "lichen" or "rose" or "orange";
  var bounds=r.bounds;
  tiers.Add(new Tier{renderer=r,bounds=bounds,limit=petals?36:132,shadows=!petals});
 }
 float nextRefresh;
 void RefreshDistance(){
  if(Time.time<nextRefresh||!hero)return;
  nextRefresh=Time.time+.18f;
  var center=hero.position;
  foreach(var t in tiers){
   float d=t.bounds.SqrDistance(center);
   bool visible=d<t.limit*t.limit;
   if(t.renderer.enabled!=visible)t.renderer.enabled=visible;
   if(!visible)continue;
   var shadow=t.shadows&&d<29*29?ShadowCastingMode.On:ShadowCastingMode.Off;
   if(t.renderer.shadowCastingMode!=shadow)t.renderer.shadowCastingMode=shadow;
   if(!t.far)continue;
   var mesh=d<t.span*t.span?t.near:t.far;
   if(t.filter.sharedMesh!=mesh)t.filter.sharedMesh=mesh;
  }
 }
}
