using UnityEngine;
using System.Runtime.InteropServices;

// Unity owns the terrain, wind, water and lighting. The journal runs the same
// actor rig, activities and saves as its other environments on this render tick.
public partial class IslandWorld {
#if UNITY_WEBGL && !UNITY_EDITOR
 [DllImport("__Internal")] static extern void YatraTrees(float[] data,int count);
 [DllImport("__Internal")] static extern int YatraJoin(float[] field);
 [DllImport("__Internal")] static extern int YatraView(float[] view);
#endif
 readonly System.Collections.Generic.List<float> trunks=new();
 bool home;
 Camera lens;
 readonly float[] view=new float[29];
 void JoinHome(){
#if UNITY_WEBGL && !UNITY_EDITOR
  home=YatraJoin(heights)!=0;
  if(home){
   WebGLInput.captureAllKeyboardInput=false;
   lens=Camera.main;
  }
#endif
 }
 void LateUpdate(){
#if UNITY_WEBGL && !UNITY_EDITOR
  if(!home)return;
  lens.enabled=YatraView(view)!=0;
  if(!lens.enabled)return;
  // Three uses -Z forward. Reflect the world and camera basis together.
  lens.transform.SetPositionAndRotation(new Vector3(view[0],view[1],-view[2]),
   Quaternion.LookRotation(new Vector3(view[3],view[4],-view[5]),new Vector3(view[6],view[7],-view[8])));
  var projection=new Matrix4x4();
  for(int i=0;i<16;i++)projection[i]=view[i+9];
  lens.projectionMatrix=projection;
  hero.position=new Vector3(view[25],view[26],-view[27]);
  Shader.SetGlobalVector("_Hero",hero.position);
  Shader.SetGlobalFloat("_DayPhase",view[28]);
#endif
 }
}
