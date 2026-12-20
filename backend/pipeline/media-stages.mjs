import fs from "node:fs";
import { all,one,run,now } from "../database.mjs";
import { MAX_MEDIA_WORKERS } from "../worker-runtime.mjs";
import { check } from "../errors.mjs";
import { board } from "../storyboard.mjs";
import { production } from "../video-production.mjs";
import { quality } from "../quality.mjs";
import { timeline } from "../timeline.mjs";
import { audio } from "../audio.mjs";
import { makeVoice } from "../audio-voice.mjs";
import { getSource, available, sourceFrames } from "../timeline-media.mjs";
import { getVersion } from "../timeline-store.mjs";
import { inspectVideo, sha256 } from "../video-media.mjs";
import { local } from "../storage.mjs";
import { baseMix } from "../../shared/audio-model.mjs";
import { clip, defaults, lengthOf, track } from "../../shared/timeline-model.mjs";
import { stageKeys } from "../../shared/pipeline.mjs";
import { parseCues } from "../../shared/subtitle-model.mjs";
import {
  done,
  skip,
  blocked,
  review,
  boardArgs,
  productionManifest,
  hasPicture,
} from "./preproduction.mjs";
import { tokenFor } from "./store.mjs";
import { roughPath } from "./intake.mjs";

const previous = (c, key) => c.outputs[key];
const waiting = (checkpoint, progress) => ({
  state: "READY",
  checkpoint,
  progress,
});
const stageToken = (c) => tokenFor(c.stage.id, c.stage.doc.generation);
const actionError = (state, message) => ({ state, message });
async function enqueue(c, service, op, request, readState) {
  const existing = c.stage.doc.checkpoint;
  if (!existing) {
    const job = await service({
      id: c.id,
      op,
      token: stageToken(c),
      ...request,
    });
    return waiting({ job: job.id, engine: op }, 0);
  }
  return readState(existing);
}
function failed(status) {
  return ["FAILED", "CANCELLED", "UNKNOWN"].includes(status);
}
function timelineRef(r) {
  return { sequence: r.sequence, revision: r.revision };
}
async function saveTimeline(c, value, doc) {
  const result = await timeline({
    id: c.id,
    op: "save",
    ...timelineRef(value),
    doc,
  });
  return { ...value, revision: result.revision };
}
async function appendVideos(c,doc){
 const ids=c.settings.input.videos;
 if(!ids?.length)return doc;
 const trackVideo=track("video","Clip nhập thêm");
 let cursor=lengthOf(doc);
 for(const id of ids){
  const source=await getSource(c.id,id);
  check(available(source)&&source.kind==="video","Clip nhập thêm không khả dụng.");
  const count=sourceFrames(source,doc.fps);
  check(count>0,"Clip nhập thêm không có frame.");
  trackVideo.clips.push(clip("video",cursor,count,{source:id,label:source.label}));
  cursor+=count;
 }
 doc.tracks.push(trackVideo);
 return doc;
}
function renderStage(c, value, spec = {}) {
  return enqueue(
    c,
    timeline,
    "render",
    { ...timelineRef(value), ...spec },
    async (checkpoint) => {
      const row = await one(
        "SELECT state,progress,result,error FROM timeline_renders WHERE project=? AND id=?",
        c.id,
        checkpoint.job,
      );
      check(row, "Job Timeline đã bị mất.", 409);
      if (failed(row.state))
        return {
          ...actionError(
            row.state === "UNKNOWN" ? "UNKNOWN" : "FAILED",
            row.error || "Job Timeline không hoàn thành.",
          ),
          checkpoint,
        };
      if (row.state !== "COMPLETED") return waiting(checkpoint, row.progress);
      const result = JSON.parse(row.result);
      return done({ ...value, ...result, job: checkpoint.job });
    },
  );
}
function videoArtifacts(m,takes){
 const selected=new Map(takes.filter(t=>t.selected).map(t=>[t.shot,t]));
 return m.shots.map(spec=>{
  const t=selected.get(spec.id);
  check(t,"Thiếu take chính của shot.");
  return {shot:t.shot,title:spec.title,id:t.id,file:t.doc.trimmed,sha:t.doc.processed.sha,
   thumb:t.doc.thumbnail,provider:t.doc.provider??t.provider??null,reusedFrom:t.doc.reusedFrom??null,frames:t.doc.processed.frames};
 });
}
export const mediaStages = {
  async VIDEO_GENERATION(c) {
    if (hasPicture(c)) return skip("Dùng bản dựng đã có.");
    const args=boardArgs(c),existing=c.stage.doc.checkpoint;
    const live=existing&&await all("SELECT id,shot,status,progress FROM generation_jobs WHERE project=? AND batch=? ORDER BY created,id",c.id,existing.job);
    if(live?.length&&!live.some(j=>j.status==="UNKNOWN")&&!live.every(j=>j.status==="COMPLETED"||failed(j.status)))
      return waiting({...existing,jobs:live.map(j=>({id:j.id,shot:j.shot,state:j.status,progress:j.progress??0}))},
        live.reduce((n,j)=>n+(j.status==="COMPLETED"?1:j.progress??0),0)/live.length);
    const m = await productionManifest(c),
      selected = c.pipeline.doc.affectedShots;
    const request = c.settings.input.videos ?? [],
      partial=c.settings.input.videoMap??[],
      out = c.settings.brief.output;
    check(
      !request.length || request.length === m.shots.length,
      "Số clip nhập phải bằng số shot.",
    );
    check(partial.every(row=>m.shots[row.shot-1]),"Clip nhập chỉ định shot không tồn tại.");
    const imports=new Map(request.length?request.map((id,i)=>[m.shots[i].id,id]):partial.map(row=>[m.shots[row.shot-1].id,row.id]));
    const mode = imports.size===m.shots.length
      ? "MANUAL_IMPORT"
      : c.settings.provider === "mock"
        ? "MOCK_GENERATION"
        : "LOCAL_RENDER";
    let chosen=selected?.length?selected:m.shots.map(s=>s.id);
    if(!existing&&c.settings.input.board&&!c.stage.doc.generation&&!selected?.length){
      const audit=await production({id:c.id,op:"assembly",...args});
      const ready=[];
      for(const shot of audit.shots){
        if(shot.validation!=="VALIDATED"||imports.has(shot.shot))continue;
        const source=await getSource(c.id,shot.take);
        if(source?.sha&&source.sha===await sha256(shot.source))ready.push(shot.shot);
      }
      chosen=chosen.filter(id=>!ready.includes(id));
      if(!chosen.length){
        const view=await production({id:c.id,op:"state",...args});
        return skip("Dùng các take đã xác minh.",{shots:videoArtifacts(m,view.takes),batch:null,source:"REUSED",cost:0});
      }
    }
    if (c.settings.provider === "local" && chosen.some(id=>!imports.has(id)) && !m.images.length)
      return blocked(
        "Chọn clip đã nhập hoặc gắn ảnh tham chiếu. Dùng Mock để thử với hình mô phỏng.",
      );
    const canReuse = !selected?.length;
    const options = {
      ...args,
      reuse: canReuse,
      maxConcurrent: Math.min(MAX_MEDIA_WORKERS,c.settings.brief.limits.concurrency),
      settings: { mode, height: out.height },
      ...(chosen.length!==m.shots.length ? { shots: chosen } : {}),
      ...(imports.size
        ? {
            shotSettings: Object.fromEntries(
              [...imports].map(([shot,id]) => [
                shot,
                { mode:"MANUAL_IMPORT", importId:id, hold: true },
              ]),
            ),
          }
        : {}),
    };
    return enqueue(c, production, "create", options, async (checkpoint) => {
      const state = await production({
          id: c.id,
          op: "state",
          ...args,
          batch: checkpoint.job,
        }),
        jobs = state.jobs;
      const bad = jobs.find((j) => j.status === "UNKNOWN");
      if (bad)
        return {
          ...actionError(
            "UNKNOWN",
            "Shot chưa rõ kết quả. Đối soát tại Sản xuất video trước khi tiếp tục.",
          ),
          checkpoint,
        };
      if (!jobs.every((j) => j.status === "COMPLETED" || failed(j.status)))
        return waiting(
          {...checkpoint,jobs:jobs.map(j=>({id:j.id,shot:j.shot,state:j.status,progress:j.progress??0}))},
          jobs.reduce(
            (n, j) => n + (j.status === "COMPLETED" ? 1 : (j.progress ?? 0)),
            0,
          ) / jobs.length,
        );
      const invalid=jobs.filter((j)=>failed(j.status));
      const limits=c.settings.brief.limits;
      if(limits.autoRepair&&invalid.length&&(checkpoint.repairs??0)<limits.retries&&
        invalid.every(j=>j.status==="FAILED"&&j.stage==="process"&&/FFmpeg|chuẩn hóa/i.test(j.error??"")&&!/checksum|tệp đã đổi/i.test(j.error??""))){
        for(const item of invalid)
          await production({id:c.id,op:"job",job:item.id,action:"retry",stage:"process"});
        return waiting({...checkpoint,repairs:(checkpoint.repairs??0)+1},(jobs.length-invalid.length)/jobs.length);
      }
      if (jobs.some((j) => failed(j.status)))
        return {
          ...actionError(
            "FAILED",
            jobs.find((j) => failed(j.status)).error ||
              "Có shot không hoàn thành.",
          ),
          checkpoint:{...checkpoint,jobs:jobs.map(j=>({id:j.id,shot:j.shot,state:j.status,progress:j.progress??0}))},
        };
      for (const take of state.takes.filter(t => t.batch === checkpoint.job && !t.selected)) {
        const prior = state.takes.find(t => t.shot === take.shot && t.selected);
        const decision = prior && await one("SELECT 1 FROM quality_items WHERE project=? AND json_extract(target,'$.take')=? AND approval IN ('APPROVED','APPROVED_WITH_EXCEPTIONS','REJECTED')", c.id, prior.id);
        if (prior?.approved || decision)
          return {...blocked("Take hiện tại đã có quyết định duyệt. Chọn take mới trong Sản xuất video để tiếp tục."), checkpoint};
        await production({id:c.id,op:"review",take:take.id,action:"select"});
        if (prior) prior.selected = 0;
        take.selected = 1;
      }
      const audit = await production({ id: c.id, op: "assembly", ...args });
      check(
        audit.shots.every((s) => s.validation === "VALIDATED"),
        "Thiếu take hợp lệ để bàn giao.",
      );
      const shots=videoArtifacts(m,state.takes);
      return done({
        batch: checkpoint.job,
        shots,
        affected: selected ?? null,
        source: new Set(shots.map(t=>t.provider)).size>1?"MIXED":mode,
        cost: 0,
      });
    });
  },
  async QUALITY_CONTROL(c) {
    if (hasPicture(c)) return skip("Giữ QC của bản dựng đã chọn.");
    const args = boardArgs(c),
      shots = c.pipeline.doc.affectedShots;
    return enqueue(
      c,
      quality,
      "enqueue",
      {
        ...args,
        scope: shots?.length ? "changed" : "storyboard",
        settings: {
          mode: "Quick",
          minWidth: 0,
          minHeight: 0,
          maxConcurrent: Math.min(2, c.settings.brief.limits.concurrency),
        },
      },
      async (checkpoint) => {
        const counts=await all("SELECT state,count(*) n FROM quality_items WHERE project=? AND run=? GROUP BY state",c.id,checkpoint.job);
        const total=counts.reduce((n,row)=>n+row.n,0);
        const completed=counts.find(row=>row.state==="COMPLETED")?.n??0;
        if(counts.some(row=>["PENDING","RUNNING","CANCEL_REQUESTED"].includes(row.state)))
          return waiting(checkpoint,total?completed/total:0);
        const state = await quality({
          id: c.id,
          op: "state",
          run: checkpoint.job,
        });
        if (!state.done)
          return waiting(
            checkpoint,
            state.items.filter((i) => i.state === "COMPLETED").length /
              state.items.length,
          );
        const result = await quality({ id: c.id, op: "manifest", ...args });
        const critical = state.items.some(
          (i) =>
            i.state !== "COMPLETED" ||
            i.findings.some((f) => f.severity === "CRITICAL"),
        );
        if (critical || !result.technicalReady)
          return {
            ...blocked(
              "QC phát hiện tệp lỗi hoặc chưa đạt kiểm tra kỹ thuật. Xem QC và chọn take thay thế.",
            ),
            checkpoint,
          };
        return done({
          run: checkpoint.job,
          reviewed: result.reviewed,
          shots: result.shots.map((i) => ({
            shot: i.shotId,
            take: i.takeId,
            technicalReady: i.technicalReady,
            qualityStatus: i.qualityStatus,
            issues: i.issues,
          })),
          technicalReady: true,
        });
      },
    );
  },
  async SHOT_REPAIR(c) {
    if (hasPicture(c))
      return skip("Giữ take đã chọn trong Timeline.");
    return skip(
      "Các take đã qua kiểm tra kỹ thuật. Những chỉnh sửa ngoài chuẩn hóa yêu cầu người dùng xem QC.",
      {
        technicalReady: previous(c, "QUALITY_CONTROL").technicalReady,
        normalization: "FFmpeg production queue",
      },
    );
  },
  async ROUGH_CUT(c) {
    if(c.settings.input.roughExport){
      const file=roughPath(c.id,c.settings.input.roughExport);
      check(file,"Mã rough cut không hợp lệ.");
      const meta=await inspectVideo(file,{signal:c.signal});
      const id=tokenFor(c.id,c.settings.input.roughExport,"rough-input");
      await run("INSERT INTO video_imports(id,project,created,name,file,meta) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
        id,c.id,now(),"Rough cut "+c.settings.input.roughExport.slice(0,8),file,JSON.stringify(meta));
      const asset=await getSource(c.id,id);
      check(asset?.sha===meta.sha,"Rough cut đã đổi sau khi được gắn vào dự án.");
      return done({asset:id,file,sha:meta.sha});
    }
    if(c.settings.input.rough){
      const asset=await getSource(c.id,c.settings.input.rough);
      check(available(asset)&&asset.kind==="video","Rough cut không khả dụng.");
      await verifyFile(asset.path,asset.sha);
      return skip("Giữ rough cut đã nhập.",{asset:asset.id,file:asset.path,sha:asset.sha});
    }
    if (
      c.settings.input.sequence ||
      !c.settings.approvals.includes("ROUGH_CUT")
    )
      return skip("Không yêu cầu bản ghép xem trước.");
    if (c.stage.doc.output?.file) return done(c.stage.doc.output);
    const result = await production({
      id: c.id,
      op: "rough",
      ...boardArgs(c),
      confirmQuality: c.settings.brief.limits.allowDraft,
    },undefined,{signal:c.signal,outputId:stageToken(c),publish:c.publishFile});
    return done({ file: result.file, meta: result.meta });
  },
  async TIMELINE_ASSEMBLY(c) {
    const input = c.settings.input;
    if(input.rough||input.roughExport){
      const source=await getSource(c.id,previous(c,"ROUGH_CUT").asset);
      check(available(source)&&source.kind==="video","Rough cut đã mất.");
      const {fps,height,ratio}=c.settings.brief.output,[w,h]=ratio.split(":").map(Number);
      const frames=sourceFrames(source,fps),doc=defaults(c.settings.brief.general.title||source.label,fps,Math.max(144,Math.round(height*w/h/2)*2),height);
      check(frames>0,"Rough cut không có frame.");
      doc.tracks.find(t=>t.kind==="video").clips.push(clip("video",0,frames,{source:source.id,label:source.label}));
      const sequence=await timeline({id:c.id,op:"create",title:doc.title});
      await appendVideos(c,doc);
      return done(await saveTimeline(c,{sequence:sequence.id,revision:sequence.revision,length:lengthOf(doc),sourceRough:source.id},doc));
    }
    if (input.sequence) {
      const value = await timeline({
        id: c.id,
        op: "get",
        sequence: input.sequence,
        version: input.sequenceRevision ?? undefined,
      });
      check(lengthOf(value.doc) > 0, "Timeline đầu vào chưa có clip.");
      // Giữ Timeline nguồn bất biến. Âm thanh và phụ đề tiếp theo thao tác trên bản dựng riêng.
      const copy = await timeline({
        id: c.id,
        op: "create",
        title: value.doc.title,
        ...(value.sequence.board?{board:value.sequence.board,version:value.sequence.board_version}:{}),
      });
      await appendVideos(c,value.doc);
      const saved = await saveTimeline(
        c,
        { sequence: copy.id, revision: copy.revision },
        value.doc,
      );
      return done({
        sequence: copy.id,
        revision: saved.revision,
        sourceSequence: input.sequence,
        length: lengthOf(value.doc),
      });
    }
    const args = boardArgs(c),
      assembly = await production({ id: c.id, op: "assembly", ...args });
    for (const s of assembly.shots) {
      const asset = await getSource(c.id, s.take);
      check(
        s.validation === "VALIDATED" &&
          available(asset) &&
          asset.sha === (await sha256(asset.path)),
        "Take đã mất hoặc không khớp checksum.",
      );
    }
    const sequence = await timeline({ id: c.id, op: "create", ...args });
    return done({
      sequence: sequence.id,
      revision: sequence.revision,
      length: lengthOf(sequence.doc),
    });
  },
  async VOICE_PRODUCTION(c) {
    const value = previous(c, "TIMELINE_ASSEMBLY"),
      opts = c.settings.brief.audio;
    if (opts.voiceMode === "none" || hasPicture(c))
      return skip("Dùng âm thanh nguồn hoặc trộn media đã nhập.", {
        ...value,
        takes: [],
      });
    const cues = (
      await audio({
        id: c.id,
        op: "suggest",
        ...timelineRef(value),
        lang: opts.voiceLanguage || "vi",
      })
    ).cues;
    if (!cues.length)
      return skip("Kịch bản không có lời đọc.", { ...value, takes: [] });
    const takes = c.stage.doc.checkpoint?.takes ?? [];
    if (takes.length === cues.length)
      return done({ ...value, takes, source: opts.voiceMode });
    const cue = cues[takes.length];
    const voice = await makeVoice(
      {
        id: c.id,
        mode: opts.voiceMode,
        confirmMock: opts.voiceMode === "mock",
        voice: opts.voice,
      },
      cue,
      {takeId:tokenFor(c.stage.id,c.stage.doc.generation,takes.length,cue.text),signal:c.signal},
    );
    return waiting(
      {
        takes: [
          ...takes,
          {
            cue: cue.id,
            id: voice.id,
            file: voice.path,
            sha: voice.sha,
            frame: cue.frame,
            frames: cue.frames,
          },
        ],
        engine: "voice",
      },
      (takes.length + 1) / cues.length,
    );
  },
  async AUDIO_MIXING(c) {
    const source = previous(c, "VOICE_PRODUCTION"),
      opts = c.settings.brief.audio;
    if(hasPicture(c)&&!opts.musicAsset&&!c.settings.input.audio?.length&&stageKeys.indexOf(c.settings.startAt)>stageKeys.indexOf("AUDIO_MIXING")&&!c.stage.doc.generation)
      return skip("Giữ âm thanh của Timeline đã chọn.",source);
    const checkpoint = c.stage.doc.checkpoint;
    if (checkpoint)
      return renderStage(c, checkpoint.value, { audio: true, stems: true });
    const base = await getVersion(c.id, source.sequence, source.revision);
    const doc = structuredClone(base.doc);
    const takes = source.takes ?? [];
    const externalAudio=c.settings.input.audio??[];
    for(const spec of externalAudio){
      const asset=await getSource(c.id,spec.id);
      check(asset?.kind==="audio"&&available(asset),"Âm thanh đầu vào không khả dụng.");
      const at=Math.round(spec.start*doc.fps),end=lengthOf(doc);
      check(at<end,"Âm thanh bắt đầu sau frame hình cuối.");
      if(["narration","dialogue","dubbing"].includes(spec.role))
        check(!spec.loop && (asset.samples48 ?? Math.ceil(asset.seconds*48000)) <= Math.round((end-at)*48000/doc.fps),
          "Lời đọc dài hơn phần hình. Khớp thời lượng và nhập lời qua Timeline để giữ trọn câu.");
      const lane=track("audio",asset.label);
      lane.mixer={role:spec.role,gainDb:spec.gain,pan:0,solo:false};
      lane.clips.push(clip("audio",at,Math.min(end-at,spec.loop?end:sourceFrames(asset,doc.fps)),
       {source:asset.id,label:asset.label,mix:{loop:spec.loop}}));
      doc.tracks.push(lane);
    }
    if (opts.musicAsset) {
      const asset = await getSource(c.id, opts.musicAsset);
      check(
        asset?.kind === "audio" && available(asset),
        "Nhạc nền không khả dụng.",
      );
      const bed = track("audio", "Nhạc nền");
      bed.mixer = { role: "music", gainDb: -8, pan: 0, solo: false };
      bed.clips.push(
        clip("audio", 0, lengthOf(doc), {
          source: asset.id,
          label: asset.label,
          mix: { loop: true },
        }),
      );
      doc.tracks.push(bed);
    }
    if (takes.length) {
      const voice = track(
        "audio",
        source.source === "mock" ? "Giọng mô phỏng" : "Giọng đọc",
      );
      voice.mixer = { role: "narration", gainDb: 0, pan: 0, solo: false };
      for (const take of takes) {
        const asset = await getSource(c.id, take.id);
        check(
          available(asset) && (await sha256(asset.path)) === take.sha,
          "Take lời đọc thiếu hoặc hỏng.",
        );
        voice.clips.push(
          clip(
            "audio",
            take.frame,
            Math.min(take.frames, Math.max(1, sourceFrames(asset, doc.fps))),
            { source: asset.id, label: asset.label },
          ),
        );
      }
      doc.tracks.push(voice);
    }
    if (opts.requireAudio) {
      const audible = await Promise.all(
        doc.tracks
          .filter((t) => !t.muted && !t.hidden)
          .flatMap((t) =>
            t.clips
              .filter((v) => v.source && !v.muted)
              .map((v) => getSource(c.id, v.source)),
          ),
      );
      check(
        audible.some((a) => a?.audio && available(a)),
        "Brief yêu cầu audio. Thêm nhạc, clip có tiếng hoặc chọn giọng.",
      );
    }
    if (!opts.musicAsset && !takes.length && !opts.requireAudio && !externalAudio.length)
      return skip("Giữ mix của bản dựng.", source);
    doc.master = {
      ...baseMix,
      ...doc.master,
      normalize: true,
      target: opts.targetLufs,
    };
    const variant=c.stage.doc.generation>0 ? await timeline({
      id:c.id,op:"create",title:doc.title+" · Mix "+c.stage.doc.generation,
      ...(!hasPicture(c) ? boardArgs(c) : {}),
    }) : null;
    if(variant)doc.title=variant.doc.title;
    const value = await saveTimeline(c, variant ? {...source,sequence:variant.id,revision:variant.revision} : source, doc);
    const result = await renderStage(c, value, { audio: true, stems: true });
    return { ...result, checkpoint: { ...result.checkpoint, value } };
  },
  async SUBTITLE_GENERATION(c) {
    const value = previous(c, "AUDIO_MIXING");
    const supplied=c.settings.input.subtitles;
    if(supplied){
      const {doc}=await getVersion(c.id,value.sequence,value.revision);
      const end=lengthOf(doc),cues=parseCues(supplied.text,doc,supplied.format);
      check(cues.length&&cues.every(x=>x.start+x.length<=end),"Phụ đề vượt quá độ dài hình.");
      const caption=track("subtitle","Phụ đề nhập");
      caption.clips=cues.map(x=>clip("subtitle",x.start,x.length,x));
      doc.tracks.push(caption);
      return done(await saveTimeline(c,value,doc));
    }
    if(c.settings.input.sequence&&stageKeys.indexOf(c.settings.startAt)>stageKeys.indexOf("SUBTITLE_GENERATION")&&!c.stage.doc.generation)
      return skip("Giữ phụ đề của Timeline đã chọn.",value);
    if (!c.settings.brief.audio.subtitles || c.settings.input.sequence)
      return skip("Giữ cấu hình phụ đề của bản dựng.", value);
    const [{ doc }, { cues }] = await Promise.all([
      getVersion(c.id, value.sequence, value.revision),
      audio({
        id: c.id,
        op: "suggest",
        ...timelineRef(value),
        lang: c.settings.brief.audio.voiceLanguage || "vi",
      }),
    ]);
    if (!cues.length)
      return skip("Không có câu thoại hoặc lời dẫn để tạo phụ đề.", value);
    const caption = doc.tracks.find((t) => t.kind === "subtitle");
    if (caption.clips.length) return skip("Giữ phụ đề hiện có.", value);
    for (const cue of cues)
      caption.clips.push(
        clip("subtitle", cue.frame, cue.frames, {
          text: cue.caption || cue.text,
          label: cue.speaker,
        }),
      );
    return done(await saveTimeline(c, value, doc));
  },
  async FINAL_RENDER(c) {
    const value = previous(c, "SUBTITLE_GENERATION"),
      o = c.settings.brief.output;
    const auth =
      c.settings.brief.limits.allowDraft ||
      c.stage.doc.approval?.status === "APPROVED";
    const readout = await timeline({
      id: c.id,
      op: "get",
      sequence: value.sequence,
      version: value.revision,
    });
    if (
      !auth &&
      Object.values(readout.qc).some(
        (item) => item.qualityStatus !== "READY_FOR_TIMELINE",
      )
    )
      return review(
        { sequence: value.sequence, revision: value.revision },
        "Chưa duyệt QC. Xem kết quả QC hoặc xác nhận cho phép xuất bản nháp.",
      );
    return renderStage(c, value, {
      burnSubtitles: o.burnSubtitles,
      allowDraft: auth,
      ...(o.profile ? { output: o.profile } : {}),
    });
  },
  async FINAL_VERIFICATION(c) {
    const value = previous(c, "FINAL_RENDER"),
      meta = await inspectVideo(value.file, { signal: c.signal });
    check(
      meta.sha === value.meta.sha &&
        meta.frames === value.frames &&
        meta.height === value.height &&
        meta.width === value.width &&
        Math.abs(meta.fps - value.fps) < 0.02 &&
        Math.abs(meta.seconds - value.seconds) < 0.07 &&
        meta.codec === value.meta.codec &&
        meta.audio,
      "Video cuối không khớp checksum, frame, kích thước, FPS, thời lượng, codec hoặc audio.",
    );
    if (c.settings.brief.audio.requireAudio && value.loudness)
      check(!value.loudness.clipping, "Âm thanh đầu ra bị clipping.");
    return done({
      file: value.file,
      sha: meta.sha,
      bytes: meta.bytes,
      frames: meta.frames,
      seconds: meta.seconds,
      width: meta.width,
      height: meta.height,
      fps: meta.fps,
      codec: meta.codec,
      audio: meta.audio,
      subtitles: value.burnSubtitles,
    });
  },
};
export async function verifyFile(file, digest) {
  check(
    typeof file === "string" &&
      fs.statSync(local(file), { throwIfNoEntry: false })?.isFile(),
    "Thiếu artifact đã lưu.",
  );
  check(digest === (await sha256(file)), "Artifact không khớp checksum.");
}
