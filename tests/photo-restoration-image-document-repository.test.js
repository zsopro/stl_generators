import test from "node:test";import assert from "node:assert/strict";import {openImageDocumentDB,ImageDocumentRepository} from "../photo-restoration-studio/core/imageDocumentRepository.js";
test("repository requires IndexedDB and validates immutable source inputs",async()=>{await assert.rejects(()=>openImageDocumentDB(null),/IndexedDB/);assert.throws(()=>new ImageDocumentRepository(null));});
