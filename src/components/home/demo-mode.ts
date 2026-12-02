import { createContext, useContext } from "react";

/** True on the made up demo event, so screens drop the "sample" labels meant for the plain preview. */
export const DemoMode = createContext(false);
export const useDemoMode = () => useContext(DemoMode);
