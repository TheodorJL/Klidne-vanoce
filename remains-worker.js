import {relics} from './relics.js'

self.onmessage=({data})=>{const {zones,more,buffers}=relics(data.compact);self.postMessage({zones,more},buffers)}
