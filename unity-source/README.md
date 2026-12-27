# Yatra Unity source

This folder contains the island scene, runtime scripts, shaders and resource import settings. The web app serves the compiled player in `hanu-journal/unity`.

To regenerate the resource files, run `node PortIsland.cjs ../hanu-journal` from this directory before importing the assets. The script reads the models, audio and terrain from the web app.

Use a Universal 3D project with Unity 6000.7.1f1, glTFast 6.22.0 and Input System 6.7.0. Merge this Assets folder into the project, keeping the metadata. Open `Assets/Scenes/Yatra.unity` and build that scene for WebGL to `Builds/YatraWeb` in the project. From the project root run `node /path/to/unity-source/ExportWeb.cjs /path/to/hanu-journal` to validate and copy the build. Update the player cache version in both HTML files for each new release.
