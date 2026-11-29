// Applies to the Remotion CLI only when it runs from the repo root.
// All options: https://remotion.dev/docs/config
import { Config } from "@remotion/cli/config";

Config.setEntryPoint("renderer/index.ts");
Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
