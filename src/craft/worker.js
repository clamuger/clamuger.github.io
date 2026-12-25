import {run} from "./run.js";
self.onmessage=({data})=>{
  try { self.postMessage(run(data)); }
  catch(e) { self.postMessage({error:e.message}); }
};
