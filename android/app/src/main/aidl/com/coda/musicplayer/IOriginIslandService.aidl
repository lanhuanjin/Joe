package com.coda.musicplayer;

interface IOriginIslandService {
    boolean setOriginOsMediaIslandScene(String packageName, boolean enabled);
    boolean setVivoAtomWalkmanWhitelist(String packageName, boolean enabled);
    void destroy();
    boolean restoreDeveloperState(boolean disableDeveloperOptions);
}
