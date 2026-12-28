# Yatra Unity source

This folder contains the island scene, runtime scripts, shaders and resource import settings. The web app serves the compiled player in `hanu-journal/unity`.

To regenerate the resource files, run `node PortIsland.cjs ../hanu-journal` from this directory before importing the assets. The script reads the models, audio and terrain from the web app.

Use a Universal 3D project with Unity 6000.7.1f1, glTFast 6.22.0 and Input System 6.7.0. Merge this Assets folder into the project, keeping the metadata. Open `Assets/Scenes/Yatra.unity` and build that scene for WebGL to `Builds/YatraWeb` in the project. From the project root run `node /path/to/unity-source/ExportWeb.cjs /path/to/hanu-journal` to validate and copy the build. Update the player cache version in unity-home.js and unity-island.html for each new release.


## Home integration

The WebGL player calls Plugins/Yatra.jslib once with its terrain grid and tree trunks. In Home, IslandHome.cs requests a camera and actor position each frame. The journal supplies the camera projection and draws its rig, activity props and games on a transparent canvas with a terrain depth pass. This keeps the existing account callbacks, controls, audio preferences, discoveries and rewards. Without that bridge the standalone player uses IslandWalk and its local progress.

Test in a signed-in browser or with local sample data. Check Home → Profile → Fish pond, start and exit Classic archery, then switch between all four meadow styles. Test a cold launch with the Unity data request blocked to check the Ghibli fallback.
