/*
 * LD_PRELOAD shim for scripts/firefox-boot-stall/repro.mjs (docs/pavilion/FIREFOX_CAREER_BOOT_STALL.md). Linux only.
 * Every unlink, unlinkat and rmdir of a path containing "/storage/" (a Firefox profile's site storage) first sleeps
 * SLOWFS_UNLINK_MS milliseconds, and every fsync or fdatasync of such a file SLOWFS_FSYNC_MS, standing in for a disk on
 * which deleting files is slow. Nothing else changes.
 *
 *   gcc -shared -fPIC -O2 -o /tmp/slowfs.so scripts/firefox-boot-stall/slowfs.c -ldl
 */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <string.h>
#include <stdlib.h>
#include <unistd.h>
#include <fcntl.h>
#include <stdio.h>
#include <time.h>
static int ms(const char* env, int d){ const char* v=getenv(env); return v?atoi(v):d; }
static void nap(int m){ if(m>0){ struct timespec t={m/1000,(m%1000)*1000000L}; nanosleep(&t,0);} }
static int hit(const char* p){ return p && strstr(p, "/storage/") != NULL; }
static int fdhit(int fd){ char l[64], b[4096]; snprintf(l,sizeof l,"/proc/self/fd/%d",fd); ssize_t n=readlink(l,b,sizeof b-1); if(n<=0) return 0; b[n]=0; return hit(b); }
int unlink(const char* p){ static int(*r)(const char*); if(!r) r=dlsym(RTLD_NEXT,"unlink"); if(hit(p)) nap(ms("SLOWFS_UNLINK_MS",0)); return r(p); }
int unlinkat(int d,const char* p,int f){ static int(*r)(int,const char*,int); if(!r) r=dlsym(RTLD_NEXT,"unlinkat"); if(hit(p)) nap(ms("SLOWFS_UNLINK_MS",0)); return r(d,p,f); }
int rmdir(const char* p){ static int(*r)(const char*); if(!r) r=dlsym(RTLD_NEXT,"rmdir"); if(hit(p)) nap(ms("SLOWFS_UNLINK_MS",0)); return r(p); }
int fsync(int fd){ static int(*r)(int); if(!r) r=dlsym(RTLD_NEXT,"fsync"); if(fdhit(fd)) nap(ms("SLOWFS_FSYNC_MS",0)); return r(fd); }
int fdatasync(int fd){ static int(*r)(int); if(!r) r=dlsym(RTLD_NEXT,"fdatasync"); if(fdhit(fd)) nap(ms("SLOWFS_FSYNC_MS",0)); return r(fd); }
