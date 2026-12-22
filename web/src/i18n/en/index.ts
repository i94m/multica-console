import core from "./core";
import overview from "./overview";
import analytics from "./analytics";
import workspaces from "./workspaces";
import users from "./users";
import agents from "./agents";
import resources from "./resources";
import accounts from "./accounts";

const translations: Record<string, string> = {
  ...core,
  ...overview,
  ...analytics,
  ...workspaces,
  ...users,
  ...agents,
  ...resources,
  ...accounts,
};

export default translations;
