import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HandTracking, cameraErrorMessage } from '../dist/js/tracking.js';

const original = {};
const context = { clearRect() {} };
before(() => {
  for (const name of ['window', 'document', 'navigator', 'cancelAnimationFrame']) original[name] = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis,'window',{configurable:true,value:{isSecureContext:true}});
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>context})}});
  Object.defineProperty(globalThis,'cancelAnimationFrame',{configurable:true,value:()=>{}});
});
after(() => {
  for(const [name,descriptor] of Object.entries(original)) {
    if(descriptor) Object.defineProperty(globalThis,name,descriptor); else delete globalThis[name];
  }
});
function fixture(getUserMedia) {
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia}}});
  const video={srcObject:null,videoWidth:640,videoHeight:480,play:async()=>{},pause(){}};
  const overlay={width:640,height:480,getContext:()=>context};
  const errors=[];
  const tracker=new HandTracking(video,overlay,()=>{},error=>errors.push(error));
  tracker.load=async()=>{}; tracker.loop=()=>{};
  return {tracker,video,errors};
}
function stream() {
  const track={stopped:false,onended:null,stop(){this.stopped=true;}};
  return {track,getTracks:()=>[track],getVideoTracks:()=>[track]};
}
test('a camera permission response arriving after cancellation is immediately released',async()=>{
  let allow;
  const media=stream();
  const {tracker,video}=fixture(()=>new Promise(resolve=>{allow=resolve;}));
  const pending=tracker.start(()=>{}); tracker.stop(); allow(media);
  assert.equal(await pending,false); assert.equal(media.track.stopped,true);
  assert.equal(video.srcObject,null); assert.equal(tracker.running,false);
});
test('failed model initialization releases the active webcam',async()=>{
  const media=stream(); const {tracker,video}=fixture(async()=>media);
  tracker.load=async()=>{throw new Error('Model unavailable');};
  await assert.rejects(tracker.start(()=>{}),/Model unavailable/);
  assert.equal(media.track.stopped,true); assert.equal(video.srcObject,null);
});
test('switching mode during model loading cannot restart the old camera session',async()=>{
  const media=stream(); const {tracker,video}=fixture(async()=>media);
  let finishLoading; let beganLoading;
  const ready=new Promise(resolve=>{beganLoading=resolve;});
  tracker.load=()=>{beganLoading(); return new Promise(resolve=>{finishLoading=resolve;});};
  const pending=tracker.start(()=>{}); await ready; tracker.stop(); finishLoading();
  assert.equal(await pending,false); assert.equal(tracker.running,false);
  assert.equal(media.track.stopped,true); assert.equal(video.srcObject,null);
});
test('camera disconnection stops tracking and reports an actionable error',async()=>{
  const media=stream(); const {tracker,errors,video}=fixture(async()=>media);
  assert.equal(await tracker.start(()=>{}),true); assert.equal(tracker.running,true);
  media.track.onended();
  assert.equal(tracker.running,false); assert.equal(video.srcObject,null);
  assert.equal(errors.length,1); assert.match(errors[0].message,/disconnected/);
});
test('permission denial keeps the camera off and offers mouse mode',async()=>{
  const error=new Error('Denied');error.name='NotAllowedError';
  const {tracker,video}=fixture(async()=>{throw error;});
  await assert.rejects(tracker.start(()=>{}),error);
  assert.equal(video.srcObject,null);assert.equal(tracker.running,false);
  assert.match(cameraErrorMessage(error),/mouse mode/);
});
