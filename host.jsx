// ─────────────────────────────────────────────────────────────────────────────
// host.jsx — Pont ExtendScript pour piloter Premiere Pro depuis le panel Claude
// BeatSyncer : pose des marqueurs sur les temps du beat (grille BPM)
// ─────────────────────────────────────────────────────────────────────────────

// Pose des marqueurs aux temps donnes (chaine "1.2,2.4,3.6" en secondes).
// Retourne "OK:<nombre>" ou "ERR:<raison>".
function bsAddBeatMarkers(timesStr, labelPrefix) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        if (!timesStr) return "ERR:no_times";

        var prefix = labelPrefix ? labelPrefix : "Beat";
        var parts = timesStr.split(",");
        var markers = seq.markers;
        var n = 0;

        for (var i = 0; i < parts.length; i++) {
            var t = parseFloat(parts[i]);
            if (isNaN(t) || t < 0) continue;
            var m = markers.createMarker(t); // t en secondes
            m.name = prefix + " " + (i + 1);
            n++;
        }
        return "OK:" + n;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Pose une GRILLE facon Logic : 1 marqueur par temps, le debut de chaque
// mesure (tous les N temps) est colore en rouge ("Mesure X"), les autres
// temps en cyan ("."). timesStr = "0,0.42,0.85,..." (TOUS les temps).
// Retourne "OK:<nombre>" ou "ERR:<raison>".
function bsAddGridMarkers(timesStr, beatsPerBar) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        if (!timesStr) return "ERR:no_times";

        var n = parseInt(beatsPerBar, 10);
        if (isNaN(n) || n < 1) n = 4;

        var parts = timesStr.split(",");
        var markers = seq.markers;
        var count = 0;
        var bar = 1;

        for (var i = 0; i < parts.length; i++) {
            var t = parseFloat(parts[i]);
            if (isNaN(t) || t < 0) continue;
            var m = markers.createMarker(t);
            if ((i % n) === 0) {
                m.name = "Mesure " + bar;
                try { m.setColorByIndex(1); } catch (e1) {} // 1 = rouge
                bar++;
            } else {
                m.name = ".";
                try { m.setColorByIndex(7); } catch (e2) {} // 7 = cyan
            }
            count++;
        }
        return "OK:" + count;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Un marqueur pose par le panneau (les marqueurs mis a la main ne sont jamais touches).
function bsEstNotre(m) { return /^(\.|(Mesure|Beat) \d+)$/.test(String(m.name)); }

// Supprime les marqueurs poses par le panneau.
// Retourne "OK:<supprimes>/<gardes>" ou "ERR:<raison>".
function bsClearMarkers() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";

        var markers = seq.markers;
        var count = 0;
        var m = markers.getFirstMarker();
        // On collecte d'abord, puis on supprime (l'iteration se casse sinon)
        var toDelete = [], gardes = 0;
        while (m) {
            if (bsEstNotre(m)) toDelete.push(m); else gardes++;
            m = markers.getNextMarker(m);
        }
        for (var i = 0; i < toDelete.length; i++) {
            markers.deleteMarker(toDelete[i]);
            count++;
        }
        return "OK:" + count + "/" + gardes;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Pose des marqueurs a des temps donnes avec une couleur + un prefixe de nom.
// colorIndex : 1=rouge, 7=cyan, etc. prefix "." => nom "." sans numero.
// Retourne "OK:<nombre>" ou "ERR:<raison>".
function bsAddMarkersColored(timesStr, colorIndex, prefix) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        if (!timesStr) return "OK:0";

        var ci = parseInt(colorIndex, 10);
        if (isNaN(ci)) ci = 1;

        var parts = timesStr.split(",");
        var markers = seq.markers;
        var n = 0, im = Number(seq.timebase) / 254016000000, deja = {};
        for (var x = markers.getFirstMarker(); x; x = markers.getNextMarker(x)) if (bsEstNotre(x)) deja[Math.round(x.start.seconds / im)] = 1;
        for (var i = 0; i < parts.length; i++) {
            var t = parseFloat(parts[i]);
            if (isNaN(t) || t < 0 || deja[Math.round(t / im)]) continue;
            var m = markers.createMarker(t);
            if (prefix === ".") { m.name = "."; }
            else { m.name = prefix + " " + (i + 1); }
            try { m.setColorByIndex(ci); } catch (eC) {}
            n++;
        }
        return "OK:" + n;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// DIAGNOSTIC : liste les clips sur la timeline (positions, in-point, marqueurs detectes).
// Ne modifie RIEN. Sert a savoir ce que l'API expose avant de coder le deplacement.
function bsDiagTimeline() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        var out = [];
        out.push("Pistes: V=" + seq.videoTracks.numTracks + " A=" + seq.audioTracks.numTracks);

        for (var v = 0; v < seq.videoTracks.numTracks; v++) {
            var track = seq.videoTracks[v];
            for (var c = 0; c < track.clips.numItems; c++) {
                var it = track.clips[c];
                var mkClip = "?";
                try { mkClip = it.projectItem.getMarkers().numMarkers; } catch (e1) { mkClip = "non"; }
                out.push("V" + (v + 1) + " [" + it.name + "] start="
                    + (Math.round(it.start.seconds * 100) / 100) + "s in="
                    + (Math.round(it.inPoint.seconds * 100) / 100) + "s marqueurs(master)=" + mkClip);
            }
        }
        // marqueurs de sequence (au cas ou les marqueurs A seraient stockes la)
        var sm = 0;
        try { sm = seq.markers.numMarkers; } catch (e2) {}
        out.push("Marqueurs de sequence=" + sm);
        return "OK:" + out.join("  ||  ");
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Renvoie la position actuelle de la tete de lecture, en secondes.
// Retourne "OK:<secondes>" ou "ERR:<raison>".
function bsGetPlayhead() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        var pos = seq.getPlayerPosition();
        return "OK:" + pos.seconds;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Collecte tous les clips du projet qui ont au moins 1 marqueur (= les rushs à caler).
// Retourne un tableau d'objets {item, offset (s), name}. Ignore les sequences.
function bsCollectMarkedClips() {
    var result = [];
    function walk(item) {
        if (!item || !item.children) return;
        for (var i = 0; i < item.children.numItems; i++) {
            var child = item.children[i];
            if (child.type === 2) { walk(child); continue; } // 2 = BIN (dossier)
            try {
                if (child.isSequence && child.isSequence()) continue; // pas les sequences
                var mk = child.getMarkers();
                if (mk && mk.numMarkers > 0) {
                    var m = mk.getFirstMarker();
                    result.push({ item: child, offset: m.start.seconds, name: child.name });
                }
            } catch (e) {}
        }
    }
    walk(app.project.rootItem);
    return result;
}

// APERCU : dit ou chaque rush marque serait place (sans rien toucher).
// anchorStr = position d'ancrage en secondes (le drop sur l'instru).
function bsPreviewRushes(anchorStr) {
    try {
        var anchor = parseFloat(anchorStr);
        if (isNaN(anchor)) return "ERR:bad_anchor";
        var clips = bsCollectMarkedClips();
        if (!clips.length) return "ERR:no_marked_clips";
        var lines = [];
        for (var i = 0; i < clips.length; i++) {
            var start = anchor - clips[i].offset;
            if (start < 0) {
                lines.push(clips[i].name + " -> 0s (tete coupee de " + (Math.round(-start * 100) / 100) + "s)");
            } else {
                lines.push(clips[i].name + " -> " + (Math.round(start * 100) / 100) + "s");
            }
        }
        return "OK:" + clips.length + "::" + lines.join("  |  ");
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Regle le point d'entree d'un clip (essaie plusieurs signatures selon la version).
function bsSetClipIn(item, t) {
    try { item.setInPoint(t, 4); return true; } catch (e1) {}
    try { item.setInPoint(t, 1); return true; } catch (e2) {}
    try { item.setInPoint(t); return true; } catch (e3) {}
    return false;
}

// PLACE chaque rush marque sur sa propre piste video, drop aligne sur l'ancrage.
function bsPlaceRushesOnAnchor(anchorStr) {
    try {
        var anchor = parseFloat(anchorStr);
        if (isNaN(anchor)) return "ERR:bad_anchor";
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        var clips = bsCollectMarkedClips();
        if (!clips.length) return "ERR:no_marked_clips";

        // ajoute des pistes video si pas assez (via QE).
        if (seq.videoTracks.numTracks < clips.length) {
            app.enableQE();
            var manque = clips.length - seq.videoTracks.numTracks;
            qe.project.getActiveSequence().addTracks(manque, seq.videoTracks.numTracks, 0, 0);
        }

        var placed = 0;
        for (var i = 0; i < clips.length; i++) {
            var start = anchor - clips[i].offset;
            var inPoint = 0;
            // Si la tete depasse avant 0 : on coupe ce qui depasse, le rush demarre a 0,
            // et le drop reste cale sur l'ancrage.
            if (start < 0) { inPoint = -start; start = 0; }
            bsSetClipIn(clips[i].item, inPoint);
            var track = seq.videoTracks[i];
            track.overwriteClip(clips[i].item, start); // start en secondes
            placed++;
        }
        return "OK:" + placed;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// APERCU (selection) : pour chaque clip SELECTIONNE qui a un marqueur, dit de combien
// il bougerait pour caler son marqueur (drop) sur l'ancrage. Ne touche a rien.
function bsPreviewSelectedShift(anchorStr) {
    try {
        var anchor = parseFloat(anchorStr);
        if (isNaN(anchor)) return "ERR:bad_anchor";
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        var sel = seq.getSelection();
        if (!sel || sel.length === 0) return "ERR:no_selection";

        var lines = [];
        var n = 0;
        for (var i = 0; i < sel.length; i++) {
            var it = sel[i];
            var mk = null;
            try { mk = it.projectItem.getMarkers(); } catch (e) {}
            if (!mk || mk.numMarkers === 0) continue;
            var offset = mk.getFirstMarker().start.seconds;
            var dropPos = it.start.seconds + (offset - it.inPoint.seconds);
            var shift = anchor - dropPos;
            lines.push(it.name + " : " + (shift >= 0 ? "+" : "") + (Math.round(shift * 100) / 100) + "s");
            n++;
        }
        if (n === 0) return "ERR:no_marked_selection";
        return "OK:" + n + "::" + lines.join("  |  ");
    } catch (e) { return "ERR:" + e.toString(); }
}

// DEPLACE chaque clip SELECTIONNE (qui a un marqueur) pour caler son drop sur l'ancrage.
// Lecture LIVE de la position -> si video+audio lies, pas de double-deplacement.
function bsMoveSelectedToAnchor(anchorStr) {
    try {
        var anchor = parseFloat(anchorStr);
        if (isNaN(anchor)) return "ERR:bad_anchor";
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        var sel = seq.getSelection();
        if (!sel || sel.length === 0) return "ERR:no_selection";

        var moved = 0, trimmed = 0, failed = 0;
        for (var i = 0; i < sel.length; i++) {
            var it = sel[i];
            var mk = null;
            try { mk = it.projectItem.getMarkers(); } catch (e) {}
            if (!mk || mk.numMarkers === 0) continue;
            var offset = mk.getFirstMarker().start.seconds;
            var dropPos = it.start.seconds + (offset - it.inPoint.seconds); // lecture LIVE
            var shift = anchor - dropPos;
            var target = it.start.seconds + shift;

            if (Math.abs(shift) < 0.0005) { moved++; continue; } // deja cale (ou audio deja suivi)

            if (target >= -0.0001) {
                it.move(shift); // cas simple : glisse (+ droite / - gauche)
                moved++;
            } else {
                // tete avant 0 : on rogne la tete (in-point) puis on pousse le debut a 0.
                var ok = false;
                try {
                    var H = offset - it.inPoint.seconds - anchor; // duree a rogner dans la tete
                    var tIn = new Time();
                    tIn.seconds = it.inPoint.seconds + H;
                    it.inPoint = tIn;            // rogne la tete
                    it.move(-it.start.seconds);  // pousse le debut a 0 (lecture live)
                    ok = true;
                } catch (eT) { ok = false; }
                if (ok) { trimmed++; } else { failed++; }
            }
        }
        return "OK:" + moved + " glisses / " + trimmed + " rognes / " + failed + " echoues";
    } catch (e) { return "ERR:" + e.toString(); }
}

// Convertit des secondes en timecode "HH:MM:SS:FF" (non drop-frame).
function bsSecToTC(t, fps) {
    var totalFrames = Math.round(t * fps);
    var f = totalFrames % Math.round(fps);
    var totalSec = Math.floor(totalFrames / Math.round(fps));
    var s = totalSec % 60;
    var mm = Math.floor(totalSec / 60) % 60;
    var hh = Math.floor(totalSec / 3600);
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return p(hh) + ":" + p(mm) + ":" + p(s) + ":" + p(f);
}

// Coupe la timeline (toutes les pistes video, + audio si includeAudio="1")
// aux temps donnes ("5.0,7.2,..."). Utilise le QE DOM (razor).
// Retourne "OK:<nb coupes>" ou "ERR:<raison>".
function bsCutMeasures(timesStr, includeAudio) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        if (!timesStr) return "ERR:no_times";

        app.enableQE();
        var qeSeq = qe.project.getActiveSequence();
        if (!qeSeq) return "ERR:qe_no_sequence";

        var settings = seq.getSettings();
        var fps = 254016000000 / settings.videoFrameRate.ticks;

        var parts = timesStr.split(",");
        var nv = qeSeq.numVideoTracks;
        var na = qeSeq.numAudioTracks;
        var nCuts = 0, reds = [];
        for (var rv = 0; rv < seq.videoTracks.numTracks; rv++) {
            reds[rv] = [];
            for (var rc = 0; rc < seq.videoTracks[rv].clips.numItems; rc++) {
                var rr = seq.videoTracks[rv].clips[rc];
                if (rtEstRed(rr)) reds[rv].push([rr.start.seconds, rr.end.seconds]);
            }
        }
        function surRed(piste, t) {
            var R = reds[piste] || [];
            for (var z = 0; z < R.length; z++) if (t > R[z][0] && t < R[z][1]) return true;
            return false;
        }

        for (var i = 0; i < parts.length; i++) {
            var t = parseFloat(parts[i]);
            if (isNaN(t) || t < 0) continue;
            var tc = bsSecToTC(t, fps);

            for (var v = 0; v < nv; v++) {
                var vt = qeSeq.getVideoTrackAt(v);
                if (vt && !surRed(v, t)) vt.razor(tc);
            }
            if (includeAudio === "1" || includeAudio === true) {
                for (var a = 0; a < na; a++) {
                    var at = qeSeq.getAudioTrackAt(a);
                    if (at) at.razor(tc);
                }
            }
            nCuts++;
        }
        if (includeAudio === "1" || includeAudio === true) try { bsRattache(seq); } catch (eL) {}
        return "OK:" + nCuts;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Duplique la sequence active (securite avant de couper) et ouvre la copie.
// Retourne "OK:<nom de la copie>" ou "ERR:<raison>".
function bsDuplicateSequence() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        var seqs = app.project.sequences, avant = {}, i;
        for (i = 0; i < seqs.numSequences; i++) avant[seqs[i].sequenceID] = 1;

        seq.clone(); // cree une copie dans le projet

        // La copie = la seule sequence qui n'existait pas avant (le nom ne suffit pas s'il y a deja des copies).
        seqs = app.project.sequences;
        var newSeq = null;
        for (i = 0; i < seqs.numSequences; i++) if (!avant[seqs[i].sequenceID]) newSeq = seqs[i];
        if (newSeq) {
            app.project.openSequence(newSeq.sequenceID);
            return "OK:" + newSeq.name;
        }
        return "OK:copie creee (ouvre-la dans le panneau Projet)";
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Test : une seule coupe a la position de la tete de lecture.
function bsCutAtPlayhead(includeAudio) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        var pos = seq.getPlayerPosition();
        return bsCutMeasures("" + pos.seconds, includeAudio);
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Renvoie le nom du projet Premiere ouvert (clé pour mémoriser le BPM par projet).
function bsGetProjectName() {
    try {
        if (!app.project) return "ERR:no_project";
        return "OK:" + app.project.name;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Petit test de connexion : renvoie le nom de la sequence active.
function bsPing() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        return "OK:" + seq.name;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// ─── RACCORDER LES VIDES (close gaps / ripple) ──────────────────────────────
// Choisit les pistes a traiter : celles contenant au moins un clip selectionne.
// Si rien n'est selectionne -> toutes les pistes (video + audio).
function bsGapTargetTracks(seq) {
    var sel = seq.getSelection();
    var ids = {}, hasSel = false;
    if (sel && sel.length) {
        for (var i = 0; i < sel.length; i++) {
            if (sel[i] && sel[i].nodeId != null) { ids[sel[i].nodeId] = true; hasSel = true; }
        }
    }
    var out = [];
    function scan(coll, label) {
        for (var t = 0; t < coll.numTracks; t++) {
            var trk = coll[t];
            if (!hasSel) { out.push({ track: trk, label: label + (t + 1) }); continue; }
            for (var c = 0; c < trk.clips.numItems; c++) {
                if (trk.clips[c] && ids[trk.clips[c].nodeId]) { out.push({ track: trk, label: label + (t + 1) }); break; }
            }
        }
    }
    scan(seq.videoTracks, "V");
    scan(seq.audioTracks, "A");
    return { tracks: out, hasSel: hasSel };
}

// Calcule le plan de raccordement d'une piste : le 1er clip reste en place,
// chaque clip suivant glisse a gauche du CUMUL des vides qui le precedent
// (sinon on ne comblerait qu'un trou sur deux).
function bsGapPlanForTrack(trk) {
    var arr = [];
    for (var c = 0; c < trk.clips.numItems; c++) {
        var adj = false; try { adj = trk.clips[c].isAdjustmentLayer(); } catch (e) {}
        if (trk.clips[c].name.indexOf("RED ") === 0) adj = true;
        if (!adj) arr.push(trk.clips[c]);
    }
    arr.sort(function (a, b) { return a.start.seconds - b.start.seconds; });
    var plan = [], gaps = 0, cum = 0, EPS = 0.0005;
    if (arr.length < 2) return { gaps: 0, recovered: 0, plan: plan };
    var prevEnd = arr[0].end.seconds;
    for (var i = 1; i < arr.length; i++) {
        var clip = arr[i];
        var gap = clip.start.seconds - prevEnd;
        if (gap > EPS) { cum += gap; gaps++; }
        if (cum > EPS) plan.push({ item: clip, shift: -cum, d: clip.start.seconds, f: clip.end.seconds });
        prevEnd = clip.end.seconds;
    }
    return { gaps: gaps, recovered: cum, plan: plan };
}

// Le son d'un plan : ses clips lies, et a defaut le son de meme source, meme debut, meme fin
// (une coupe faite par script detache le son de l'image).
function bsCle(c, im) { var id = ""; try { id = c.projectItem.nodeId; } catch (e) {} return id ? id + "|" + Math.round(c.start.seconds / im) + "|" + Math.round(c.end.seconds / im) : ""; }
function bsCarteSons(seq) {
    var M = {}, im = Number(seq.timebase) / 254016000000;
    for (var t = 0; t < seq.audioTracks.numTracks; t++) for (var i = 0; i < seq.audioTracks[t].clips.numItems; i++) {
        var c = seq.audioTracks[t].clips[i], k = bsCle(c, im); if (k) (M[k] = M[k] || []).push(c);
    }
    return { M: M, im: im };
}
function bsLies(item, carte) {
    var o = [], vus = {}, i;
    vus[item.nodeId] = 1;
    function ajoute(x) { if (x && !vus[x.nodeId]) { vus[x.nodeId] = 1; o.push(x); } }
    try { var L = item.getLinkedItems(); for (i = 0; L && i < L.numItems; i++) ajoute(L[i]); } catch (e) {}
    var S = carte.M[bsCle(item, carte.im)] || []; for (i = 0; i < S.length; i++) ajoute(S[i]);
    return o;
}
// Rattache image et son des morceaux coupes, puis remet la selection comme avant.
function bsRattache(seq) {
    if (typeof seq.linkSelection !== "function") return 0;
    var carte = bsCarteSons(seq), n = 0, garde = [], t, i, k, T, c;
    var pistes = []; for (t = 0; t < seq.videoTracks.numTracks; t++) pistes.push(seq.videoTracks[t]); for (t = 0; t < seq.audioTracks.numTracks; t++) pistes.push(seq.audioTracks[t]);
    for (t = 0; t < pistes.length; t++) { T = pistes[t].clips; for (i = 0; i < T.numItems; i++) if (T[i].isSelected()) { garde.push(T[i]); T[i].setSelected(false, false); } }
    for (t = 0; t < seq.videoTracks.numTracks; t++) {
        T = seq.videoTracks[t].clips;
        for (i = 0; i < T.numItems; i++) {
            c = T[i]; var L = null; try { L = c.getLinkedItems(); } catch (e) {}
            if (L && L.numItems > 1) continue;
            var S = carte.M[bsCle(c, carte.im)]; if (!S) continue;
            c.setSelected(true, false); for (k = 0; k < S.length; k++) S[k].setSelected(true, false);
            seq.linkSelection(); n++;
            c.setSelected(false, false); for (k = 0; k < S.length; k++) S[k].setSelected(false, false);
        }
    }
    for (i = 0; i < garde.length; i++) garde[i].setSelected(true, false);
    return n;
}
// Une piste son dont les clips vont avec une video ciblee suit la video : elle n'a pas son propre calcul.
function bsGapPlans(tt, carte) {
    var suit = {}, out = [], i, j, k, L;
    for (i = 0; i < tt.tracks.length; i++) if (tt.tracks[i].label.charAt(0) === "V") {
        var C = tt.tracks[i].track.clips;
        for (j = 0; j < C.numItems; j++) { L = bsLies(C[j], carte); for (k = 0; k < L.length; k++) suit[L[k].nodeId] = 1; }
    }
    for (i = 0; i < tt.tracks.length; i++) {
        var T = tt.tracks[i], son = false;
        if (T.label.charAt(0) === "A") for (j = 0; j < T.track.clips.numItems && !son; j++) if (suit[T.track.clips[j].nodeId]) son = true;
        if (!son) out.push({ label: T.label, p: bsGapPlanForTrack(T.track) });
    }
    return out;
}

// APERCU : liste les vides par piste, sans rien toucher.
function bsCloseGapsPreview() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        var tt = bsGapTargetTracks(seq);
        var lines = [], totalGaps = 0;
        var P = bsGapPlans(tt, bsCarteSons(seq));
        for (var i = 0; i < P.length; i++) {
            var p = P[i].p;
            if (p.gaps > 0) {
                totalGaps += p.gaps;
                lines.push(P[i].label + " : " + p.gaps + " vide(s), " + (Math.round(p.recovered * 100) / 100) + "s a recuperer");
            }
        }
        if (totalGaps === 0) return "ERR:no_gaps";
        var scope = tt.hasSel ? "pistes selectionnees" : "toutes les pistes";
        return "OK:(" + scope + ")  |  " + lines.join("  |  ");
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// RACCORDE : ferme les vides sur les pistes ciblees (clips tires vers la gauche).
// Les shifts sont calcules sur les positions d'origine et appliques de gauche a
// droite, donc pas de collision et chaque clip atterrit pile au bon endroit.
function bsCloseGaps() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        var tt = bsGapTargetTracks(seq);
        var totalGaps = 0, totalRec = 0, tracksTouched = 0;
        var carte = bsCarteSons(seq), P = bsGapPlans(tt, carte), im = Number(seq.timebase) / 254016000000, i, j, k, reds = [], ref = [];
        // Transitions RED : chacune suivra le plan de sa coupe.
        for (i = 0; i < P.length; i++) if (P[i].label.charAt(0) === "V") ref = ref.concat(P[i].p.plan);
        for (i = 0; i < seq.videoTracks.numTracks; i++) for (j = 0; j < seq.videoTracks[i].clips.numItems; j++) {
            var r = seq.videoTracks[i].clips[j]; if (!rtEstRed(r)) continue;
            var y = r.start.seconds, z = r.end.seconds, m = null, dessous = null;
            for (k = 0; k < ref.length; k++) {
                if (ref[k].d >= y - im / 2 && ref[k].d < Math.min(z, y + 12.5 * im) && (!m || ref[k].d < m.d)) m = ref[k];
                if (ref[k].d <= y && ref[k].f > y) dessous = ref[k];
            }
            m = m || dessous; if (m) reds.push({ item: r, y: y, shift: m.shift });
        }
        reds.sort(function (a, b) { return a.y - b.y; });
        for (i = 0; i < P.length; i++) if (P[i].label.charAt(0) === "V") for (j = 0; j < P[i].p.plan.length; j++) P[i].p.plan[j].sons = bsLies(P[i].p.plan[j].item, carte);
        for (i = 0; i < P.length; i++) {
            var p = P[i].p;
            if (p.gaps === 0) continue;
            for (j = 0; j < p.plan.length; j++) {
                var q = p.plan[j], L = q.sons || [];
                q.item.move(q.shift);
                // le son lie part du meme decalage, sauf s'il a deja suivi
                for (k = 0; k < L.length; k++) if (Math.abs(L[k].start.seconds - q.d) < im / 2) L[k].move(q.shift);
            }
            totalGaps += p.gaps;
            totalRec += p.recovered;
            tracksTouched++;
        }
        for (i = 0; i < reds.length; i++) reds[i].item.move(reds[i].shift);
        if (totalGaps === 0) return "ERR:no_gaps";
        return "OK:" + totalGaps + " vide(s) ferme(s) sur " + tracksTouched + " piste(s), " + (Math.round(totalRec * 100) / 100) + "s recuperes";
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// ─── COLORATION PAR CADENCE ──────────────────────────────────────────────────
// Dossier de CE script, capture AU CHARGEMENT : $.fileName ne vaut host.jsx que
// pendant l'analyse du fichier. Appele plus tard depuis evalScript(), il est vide
// — c'est ce qui faisait echouer la recherche de cadences.txt (15/08/2026).
var BS_DIR = (function () {
    try { return File($.fileName).parent.fsName; } catch (e) { return ""; }
})();

// Retrouve cadences.txt, en essayant plusieurs emplacements connus.
// Retourne un objet { file: File|null, tries: "chemin1 | chemin2 | ..." }.
function bsTrouveCadences() {
    var pistes = [];
    if (BS_DIR) pistes.push(BS_DIR + "/cadences.txt");
    try {
        pistes.push(Folder.userData.fsName + "/Adobe/CEP/extensions/ClaudePanel/cadences.txt");
    } catch (e) {}
    pistes.push("F:/CLAUDE/PREMIERE/ClaudePanel/cadences.txt");

    for (var i = 0; i < pistes.length; i++) {
        var f = new File(pistes[i]);
        if (f.exists) return { file: f, tries: pistes.join(" | ") };
    }
    return { file: null, tries: pistes.join(" | ") };
}

// Lit la table NOM -> ips. Retourne { table: {...}, n: <nb>, err: <chaine|null> }.
function bsLisCadences() {
    var t = bsTrouveCadences();
    if (!t.file) return { table: null, n: 0, err: "ERR:no_cadences_file:" + t.tries };

    t.file.encoding = "UTF-8";
    t.file.open("r");
    var brut = t.file.read();
    t.file.close();

    var table = {}, n = 0, lignes = brut.split(/[\r\n]+/);
    for (var i = 0; i < lignes.length; i++) {
        var ligne = lignes[i];
        if (!ligne || ligne.charAt(0) === "#") continue;
        var eq = ligne.lastIndexOf("=");
        if (eq < 1) continue;
        table[ligne.substring(0, eq).toUpperCase()] = ligne.substring(eq + 1);
        n++;
    }
    if (n === 0) return { table: null, n: 0, err: "ERR:cadences_vide" };
    return { table: table, n: n, err: null };
}

// Diagnostic : ou le script cherche cadences.txt, et ce qu'il y trouve.
function bsCadencesDiag() {
    try {
        var t = bsTrouveCadences();
        if (!t.file) return "OK:INTROUVABLE. Cherche dans : " + t.tries;
        var r = bsLisCadences();
        return "OK:Trouve -> " + t.file.fsName + " (" + r.n + " rushs)";
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Liste les medias (chemins complets) des clips poses sur les pistes video de la
// sequence active, un par ligne, sans doublon. Sert au panel pour sonder avec
// ffprobe les rushs absents de cadences.txt, quel que soit le projet ouvert.
// Retourne "OK:<chemin1>\n<chemin2>..." ou "ERR:<raison>".
function bsListeMedias() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";
        var vus = {}, out = [];
        for (var v = 0; v < seq.videoTracks.numTracks; v++) {
            var tr = seq.videoTracks[v];
            for (var i = 0; i < tr.clips.numItems; i++) {
                var chemin = "";
                try { var pi = tr.clips[i].projectItem; if (pi) chemin = String(pi.getMediaPath()); } catch (e) {}
                if (chemin && !vus[chemin]) { vus[chemin] = true; out.push(chemin); }
            }
        }
        return "OK:" + out.join("\n");
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Colore les elements du projet selon la cadence REELLE du fichier source.
// La table est lue dans "cadences.txt", pose a cote de ce script et genere par
// F:\CLAUDE\PREMIERE\scan-cadences.ps1 (ffprobe). Format : "NOM=IPS" par ligne.
//
// On ne passe PAS par getFootageInterpretation() : cette API renvoie la cadence
// INTERPRETEE, donc un 50p conforme en 25 pour un ralenti serait compte en 25.
// Ici on sait ce qui a ete TOURNE.
//
// Retourne "OK:<n50>/<n25>/<ignores>" ou "ERR:<raison>".
function bsColorByCadence(col50, col25) {
    try {
        var lu = bsLisCadences();
        if (lu.err) return lu.err;
        var table = lu.table;

        var c50 = parseInt(col50, 10), c25 = parseInt(col25, 10);
        if (isNaN(c50) || isNaN(c25)) return "ERR:bad_color";

        var BIN = 2;
        if (typeof ProjectItemType !== "undefined" && ProjectItemType.BIN !== undefined) {
            BIN = ProjectItemType.BIN;
        }

        var n50 = 0, n25 = 0, ignores = 0, sansApi = 0;

        // "C:\...\P1108431.MOV" ou "P1108431.MOV" -> "P1108431"
        function racine(s) {
            if (!s) return "";
            var n = String(s).replace(/\\/g, "/");
            n = n.substring(n.lastIndexOf("/") + 1);
            var pt = n.lastIndexOf(".");
            if (pt > 0) n = n.substring(0, pt);
            return n.toUpperCase();
        }

        function parcourir(dossierProjet) {
            var enfants = dossierProjet.children;
            for (var i = 0; i < enfants.numItems; i++) {
                var it = enfants[i];
                if (it.type === BIN) { parcourir(it); continue; }

                // Le nom dans le projet d'abord (il peut avoir ete renomme),
                // sinon le nom du fichier sur le disque.
                var ips = table[racine(it.name)];
                if (ips === undefined) {
                    try { ips = table[racine(it.getMediaPath())]; } catch (e) {}
                }
                if (ips === undefined) { ignores++; continue; }

                if (typeof it.setColorLabel !== "function") { sansApi++; continue; }

                if (ips === "50")      { it.setColorLabel(c50); n50++; }
                else if (ips === "25") { it.setColorLabel(c25); n25++; }
                else                   { ignores++; }
            }
        }
        parcourir(app.project.rootItem);

        if (sansApi > 0 && n50 + n25 === 0) return "ERR:no_setcolorlabel";
        return "OK:" + n50 + "/" + n25 + "/" + ignores;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// ─── COLORATION DE LA TIMELINE ───────────────────────────────────────────────
// Colorer l'element de projet ne suffit pas : un clip deja pose sur la timeline
// garde sa propre etiquette des qu'elle a ete posee a la main. Il faut donc
// ecrire sur le trackItem lui-meme. L'API n'est pas documentee de facon fiable,
// donc on essaie deux voies : l'objet TrackItem standard, puis le QE DOM.

// Liste les membres d'un objet. filtre=null -> tout, sinon une regex.
function bsMembres(o, filtre) {
    var trouves = [];
    try {
        var r = o.reflect;
        var listes = [r.properties, r.methods];
        for (var l = 0; l < listes.length; l++) {
            var arr = listes[l];
            if (!arr) continue;
            for (var i = 0; i < arr.length; i++) {
                var nom = String(arr[i].name);
                if (!filtre || filtre.test(nom)) trouves.push(nom);
            }
        }
    } catch (e) {}
    return trouves;
}

// Diagnostic : quelles methodes de coloration existent sur CE Premiere.
function bsDiagLabelApi() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";

        var clip = null;
        for (var v = 0; v < seq.videoTracks.numTracks && !clip; v++) {
            var t = seq.videoTracks[v];
            if (t.clips.numItems > 0) clip = t.clips[0];
        }
        if (!clip) return "ERR:no_clip";

        var out = [];
        out.push("TrackItem « " + clip.name + " » :");
        out.push("  setColorLabel = " + (typeof clip.setColorLabel)
               + " | getColorLabel = " + (typeof clip.getColorLabel)
               + " | setSelected = " + (typeof clip.setSelected));
        var m = bsMembres(clip, /color|label|etiquette/i);
        out.push("  membres couleur/label : " + (m.length ? m.join(", ") : "aucun"));
        var tous = bsMembres(clip, null);
        out.push("  TOUS les membres (" + tous.length + ") : " + (tous.length ? tous.join(", ") : "reflexion indisponible"));

        // Voie QE
        try {
            app.enableQE();
            var qs = qe.project.getActiveSequence();
            if (qs) {
                var qi = null;
                for (var qv = 0; qv < qs.numVideoTracks && !qi; qv++) {
                    var qt = qs.getVideoTrackAt(qv);
                    if (qt && qt.numItems > 0) {
                        for (var j = 0; j < qt.numItems && !qi; j++) {
                            var cand = qt.getItemAt(j);
                            if (cand && String(cand.type) !== "Empty") qi = cand;
                        }
                    }
                }
                if (qi) {
                    out.push("QE item « " + qi.name + " » (type " + qi.type + ") :");
                    out.push("  setColorLabel = " + (typeof qi.setColorLabel));
                    var mq = bsMembres(qi, /color|label|etiquette/i);
                    out.push("  membres couleur/label : " + (mq.length ? mq.join(", ") : "aucun"));
                    var tq = bsMembres(qi, null);
                    out.push("  TOUS les membres QE (" + tq.length + ") : " + (tq.length ? tq.join(", ") : "reflexion indisponible"));
                } else {
                    out.push("QE : aucun item trouve.");
                }
            } else {
                out.push("QE : sequence inaccessible.");
            }
        } catch (eq) {
            out.push("QE : indisponible (" + eq.toString() + ")");
        }

        return "OK:" + out.join("\n");
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Colore les clips POSES sur la timeline selon la cadence reelle.
// Retourne "OK:<n50>/<n25>/<ignores>/<voie>" ou "ERR:<raison>".
function bsColorTimeline(col50, col25) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";

        var lu = bsLisCadences();
        if (lu.err) return lu.err;
        var table = lu.table;

        var c50 = parseInt(col50, 10), c25 = parseInt(col25, 10);
        if (isNaN(c50) || isNaN(c25)) return "ERR:bad_color";

        function racine(s) {
            if (!s) return "";
            var n = String(s).replace(/\\/g, "/");
            n = n.substring(n.lastIndexOf("/") + 1);
            var pt = n.lastIndexOf(".");
            if (pt > 0) n = n.substring(0, pt);
            return n.toUpperCase();
        }

        // Cadence d'un clip : par son element de projet, sinon par son nom.
        function cadenceDe(clip) {
            var ips;
            try {
                var pi = clip.projectItem;
                if (pi) {
                    ips = table[racine(pi.name)];
                    if (ips === undefined) {
                        try { ips = table[racine(pi.getMediaPath())]; } catch (e) {}
                    }
                }
            } catch (e) {}
            if (ips === undefined) ips = table[racine(clip.name)];
            return ips;
        }

        var n50 = 0, n25 = 0, ignores = 0, voie = "aucune";

        // Voie 1 : TrackItem.setColorLabel()
        var natif = false;
        for (var v = 0; v < seq.videoTracks.numTracks && !natif; v++) {
            var t0 = seq.videoTracks[v];
            if (t0.clips.numItems > 0 && typeof t0.clips[0].setColorLabel === "function") natif = true;
        }

        if (natif) {
            voie = "TrackItem";
            for (var v2 = 0; v2 < seq.videoTracks.numTracks; v2++) {
                var tr = seq.videoTracks[v2];
                for (var i = 0; i < tr.clips.numItems; i++) {
                    var cl = tr.clips[i];
                    var ips = cadenceDe(cl);
                    if (ips === "50")      { cl.setColorLabel(c50); n50++; }
                    else if (ips === "25") { cl.setColorLabel(c25); n25++; }
                    else                   { ignores++; }
                }
            }
            return "OK:" + n50 + "/" + n25 + "/" + ignores + "/" + voie;
        }

        // Voie 2 : QE DOM
        app.enableQE();
        var qs2 = qe.project.getActiveSequence();
        if (!qs2) return "ERR:qe_no_sequence";

        var qNatif = false;
        for (var qv2 = 0; qv2 < qs2.numVideoTracks && !qNatif; qv2++) {
            var qt2 = qs2.getVideoTrackAt(qv2);
            if (!qt2) continue;
            for (var qj = 0; qj < qt2.numItems && !qNatif; qj++) {
                var qc = qt2.getItemAt(qj);
                if (qc && typeof qc.setColorLabel === "function") qNatif = true;
            }
        }
        if (!qNatif) return "ERR:no_timeline_label_api";

        voie = "QE";
        for (var qv3 = 0; qv3 < qs2.numVideoTracks; qv3++) {
            var qt3 = qs2.getVideoTrackAt(qv3);
            if (!qt3) continue;
            for (var qk = 0; qk < qt3.numItems; qk++) {
                var qi3 = qt3.getItemAt(qk);
                if (!qi3 || String(qi3.type) === "Empty") continue;
                var ips3 = table[racine(qi3.name)];
                if (ips3 === "50")      { qi3.setColorLabel(c50); n50++; }
                else if (ips3 === "25") { qi3.setColorLabel(c25); n25++; }
                else                    { ignores++; }
            }
        }
        return "OK:" + n50 + "/" + n25 + "/" + ignores + "/" + voie;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Repli quand Premiere refuse de colorer un clip par script : on SELECTIONNE
// tous les clips d'une cadence donnee sur la timeline. Il ne reste qu'a
// appliquer l'etiquette une fois (clic droit > Etiquette, ou son raccourci).
// ipsVoulue = "50" ou "25". Retourne "OK:<nb selectionnes>" ou "ERR:<raison>".
// ipsVoulue = "25" | "50"  -> compare la cadence lue dans cadences.txt
// ipsVoulue = "120"        -> mode RALENTI : on ne regarde plus la cadence.
//   Verifie sur 91 rushs : en mode S&Q, le S5
//   bascule en conteneur .MP4 1920x1080 8 bits, alors que tous ses rushs
//   normaux sortent en .MOV 3840x2160 10 bits. Le conteneur est donc un
//   marqueur fiable a 100%, et il ne depend pas du rangement des dossiers
//   (2 ralentis etaient ranges hors du dossier "120" : ils sont quand meme pris).
function bsSelectByCadence(ipsVoulue) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERR:no_sequence";

        var modeRalenti = (String(ipsVoulue) === "120" ||
                           String(ipsVoulue).toUpperCase() === "RALENTI");

        var table = null;
        if (!modeRalenti) {
            var lu = bsLisCadences();
            if (lu.err) return lu.err;
            table = lu.table;
        }

        // Un clip est un ralenti si son media est un .MP4.
        function estRalenti(clip) {
            var chemin = "";
            try {
                var pi = clip.projectItem;
                if (pi) {
                    try { chemin = String(pi.getMediaPath()); } catch (e) {}
                    if (!chemin) chemin = String(pi.name);
                }
            } catch (e) {}
            if (!chemin) chemin = String(clip.name);
            return /\.mp4\s*$/i.test(chemin);
        }

        function racine(s) {
            if (!s) return "";
            var n = String(s).replace(/\\/g, "/");
            n = n.substring(n.lastIndexOf("/") + 1);
            var pt = n.lastIndexOf(".");
            if (pt > 0) n = n.substring(0, pt);
            return n.toUpperCase();
        }
        function cadenceDe(clip) {
            var ips;
            try {
                var pi = clip.projectItem;
                if (pi) {
                    ips = table[racine(pi.name)];
                    if (ips === undefined) {
                        try { ips = table[racine(pi.getMediaPath())]; } catch (e) {}
                    }
                }
            } catch (e) {}
            if (ips === undefined) ips = table[racine(clip.name)];
            return ips;
        }

        // Verifie que la selection par script est possible.
        var testable = null;
        for (var v0 = 0; v0 < seq.videoTracks.numTracks && !testable; v0++) {
            if (seq.videoTracks[v0].clips.numItems > 0) testable = seq.videoTracks[v0].clips[0];
        }
        if (!testable) return "ERR:no_clip";
        if (typeof testable.setSelected !== "function") return "ERR:no_setselected";

        // 1er passage : tout deselectionner. 2e : selectionner les bons.
        var n = 0;
        for (var v = 0; v < seq.videoTracks.numTracks; v++) {
            var tr = seq.videoTracks[v];
            for (var i = 0; i < tr.clips.numItems; i++) {
                tr.clips[i].setSelected(false, false);
            }
        }
        for (var v2 = 0; v2 < seq.videoTracks.numTracks; v2++) {
            var tr2 = seq.videoTracks[v2];
            for (var j = 0; j < tr2.clips.numItems; j++) {
                var cl = tr2.clips[j];
                var garde = modeRalenti ? estRalenti(cl)
                                        : (cadenceDe(cl) === String(ipsVoulue));
                if (garde) {
                    cl.setSelected(true, true);
                    n++;
                }
            }
        }
        if (n === 0) return modeRalenti ? "ERR:aucun_ralenti" : "ERR:aucun_clip_cadence";
        return "OK:" + n;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// Compte ce que le panel VA faire, sans rien modifier (bouton d'apercu).
// Retourne "OK:<n50>/<n25>/<ignores>/<total table>" ou "ERR:<raison>".
function bsColorPreview() {
    try {
        var lu = bsLisCadences();
        if (lu.err) return lu.err;
        var table = lu.table, nTable = lu.n;

        var BIN = 2;
        if (typeof ProjectItemType !== "undefined" && ProjectItemType.BIN !== undefined) {
            BIN = ProjectItemType.BIN;
        }
        var n50 = 0, n25 = 0, ignores = 0;

        function racine(s) {
            if (!s) return "";
            var n = String(s).replace(/\\/g, "/");
            n = n.substring(n.lastIndexOf("/") + 1);
            var pt = n.lastIndexOf(".");
            if (pt > 0) n = n.substring(0, pt);
            return n.toUpperCase();
        }
        function parcourir(dossierProjet) {
            var enfants = dossierProjet.children;
            for (var i = 0; i < enfants.numItems; i++) {
                var it = enfants[i];
                if (it.type === BIN) { parcourir(it); continue; }
                var ips = table[racine(it.name)];
                if (ips === undefined) {
                    try { ips = table[racine(it.getMediaPath())]; } catch (e) {}
                }
                if (ips === "50")      n50++;
                else if (ips === "25") n25++;
                else                   ignores++;
            }
        }
        parcourir(app.project.rootItem);

        return "OK:" + n50 + "/" + n25 + "/" + ignores + "/" + nTable;
    } catch (e) {
        return "ERR:" + e.toString();
    }
}

// ═════════════════════════════════════════════════════════════════════════════
// TRANSITIONS RED — un calque d'effets court, posé au-dessus de la coupe.
// Les plans ne sont jamais modifiés ; enlever = supprimer le calque.
// ═════════════════════════════════════════════════════════════════════════════
var RT_FX = {
    extension: ["AE.Impact_Grow_FX", ["Extension", "Grow"]], onde: ["AE.ADBE Wave Warp", ["Onde progressive", "Wave Warp"]],
    sphere: ["AE.ADBE Spherize", ["Sphérisation", "Spherize"]], transfo: ["AE.ADBE Geometry", ["Transformation", "Transform"]],
    dir: ["AE.ADBE Motion Blur", ["Flou directionnel (hérité)", "Directional Blur (Legacy)"]], flou: ["AE.ADBE Fast Blur", ["Flou accéléré", "Fast Blur"]],
    niveaux: ["PR.ADBE Levels", ["Niveaux", "Levels"]], teinte: ["AE.ADBE Tint", ["Teinte", "Tint"]], inversion: ["AE.ADBE Invert", ["Inversion", "Invert"]],
    tourbillon: ["AE.ADBE Twirl", ["Tourbillon (hérité)", "Twirl (Legacy)", "Tourbillon", "Twirl"]], rvb: ["AE.Impact_RGB_Split_FX", ["Fractionnement\u00a0RVB", "Fractionnement RVB", "RGB Split"]]
};
var RT_TICKS = 254016000000, RT_DOSSIER = "RED Transitions";

function rtJson(v) {
    if (v === null || v === undefined) return "null";
    if (typeof v === "number") return isFinite(v) ? String(v) : "null";
    if (typeof v === "boolean") return v ? "true" : "false";
    if (v instanceof Array) { var a = []; for (var i = 0; i < v.length; i++) a.push(rtJson(v[i])); return "[" + a.join(",") + "]"; }
    if (typeof v === "object") { var o = []; for (var k in v) if (v.hasOwnProperty(k)) o.push('"' + k + '":' + rtJson(v[k])); return "{" + o.join(",") + "}"; }
    return '"' + String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ") + '"';
}
function rtEstRed(c) { return c.name.indexOf("RED ") === 0 && c.isAdjustmentLayer(); }
function rtT(ticks) { var t = new Time(); t.ticks = String(Math.round(ticks)); return t; }
function rtDossier(creer) {
    var r = app.project.rootItem;
    for (var i = 0; i < r.children.numItems; i++) if (r.children[i].name === RT_DOSSIER && r.children[i].type === 2) return r.children[i];
    return creer ? r.createBin(RT_DOSSIER) : null;
}
function rtNomModele(seq) { return "RED calque " + seq.frameSizeHorizontal + "x" + seq.frameSizeVertical; }
function rtModele(seq) {
    var b = rtDossier(false); if (!b) return null;
    for (var i = 0; i < b.children.numItems; i++) if (b.children[i].name === rtNomModele(seq) && b.children[i].isAdjustmentLayer()) return b.children[i];
    return null;
}

// Léger : nom, format et projet, appelé à chaque retour sur le panneau (ne parcourt aucun plan).
function rtEtat() {
    try {
        var seq = app.project.activeSequence;
        return rtJson({ projet: app.project.name, seq: seq ? seq.name : null, w: seq ? Number(seq.frameSizeHorizontal) : 0, h: seq ? Number(seq.frameSizeVertical) : 0, fps: seq ? RT_TICKS / Number(seq.timebase) : 0 });
    } catch (e) { return rtJson({ err: e.toString() }); }
}
function rtAdj(c) { try { return c.isAdjustmentLayer(); } catch (e) { return false; } }
function rtOff(c) { try { return c.disabled === true; } catch (e) { return false; } }

// Coupe la plus proche de la tête de lecture (1/2 s max). Nos calques, les autres calques d'effets et les plans désactivés ne comptent pas.
// Une coupe = le début d'un plan, ou la fin d'un plan du dessus qui découvre celui du dessous.
function rtInfo(posTicks) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return rtJson({ err: "Ouvre une séquence d'abord." });
        var im = Number(seq.timebase), fps = RT_TICKS / im, pos = posTicks ? Number(posTicks) : Number(seq.getPlayerPosition().ticks), tol = im * Math.round(fps * 0.5);
        var best = null, fins = [], sous = -1, finSous = 0, fin = 0, t, i, c, d, f, e;
        for (t = seq.videoTracks.numTracks - 1; t >= 0; t--) {
            var tr = seq.videoTracks[t]; if (tr.isMuted()) continue;
            for (i = 0; i < tr.clips.numItems; i++) {
                c = tr.clips[i]; d = Number(c.start.ticks); f = Number(c.end.ticks); e = Math.abs(d - pos);
                var dedans = pos >= d && pos < f, bout = Math.abs(f - pos) <= tol;
                if (f > fin && !rtEstRed(c)) fin = f;
                if (!dedans && !bout && e > tol) continue;
                if (rtEstRed(c) || rtOff(c)) continue;
                var adj = rtAdj(c);
                if (dedans) { if (sous < 0) sous = t; if (!adj && !finSous) finSous = f; }
                if (adj) continue;
                if (e <= tol && (!best || e < best.e - im / 2)) best = { e: e, piste: t, d: d, f: f };
                if (bout) fins.push({ e: Math.abs(f - pos), piste: t, f: f });
            }
        }
        if (!finSous) sous = -1;
        fins.sort(function (a, b) { return a.e - b.e; });
        for (var z = 0; z < fins.length; z++) {
            var w = fins[z]; if (best && !(w.e < im * 1.01 && best.e > im * 1.01)) break;
            var dessous = null;
            for (t = w.piste - 1; t >= 0 && !dessous; t--) {
                if (seq.videoTracks[t].isMuted()) continue;
                for (i = 0; i < seq.videoTracks[t].clips.numItems; i++) {
                    c = seq.videoTracks[t].clips[i]; d = Number(c.start.ticks); f = Number(c.end.ticks);
                    if (d < w.f - im / 2 && f > w.f + im / 2 && !rtOff(c) && !rtAdj(c)) { dessous = { e: w.e, piste: w.piste, d: w.f, f: f }; break; }
                }
            }
            if (dessous) { best = dessous; break; }
        }
        var r = { fps: fps, im: im, w: Number(seq.frameSizeHorizontal), h: Number(seq.frameSizeVertical), pos: String(pos), sousPiste: sous, apresIci: Math.round((finSous - pos) / im), avant: 0, apres: 0, fin: String(fin), modele: rtModele(seq) ? true : false, sequence: seq.name, id: seq.sequenceID };
        if (best) {
            r.coupe = String(best.d); r.piste = best.piste; r.apres = Math.round((best.f - best.d) / im);
            for (var p = seq.videoTracks.numTracks - 1; p >= 0; p--) {
                if (seq.videoTracks[p].isMuted()) continue;
                for (var j = 0; j < seq.videoTracks[p].clips.numItems; j++) {
                    var a = seq.videoTracks[p].clips[j], da = Number(a.start.ticks), fa = Number(a.end.ticks);
                    if (da < best.d - im / 2 && fa >= best.d - im / 2 && !rtEstRed(a) && !rtOff(a) && !rtAdj(a)) r.avant = Math.max(r.avant, Math.round((best.d - da) / im));
                }
            }
        }
        return rtJson(r);
    } catch (e2) { return rtJson({ err: e2.toString() + " (ligne " + e2.line + ")" }); }
}

// Modèle de calque : 1) vidéo transparente exportée en mini-projet, 2) le panneau la marque "calque d'effets", 3) import.
function rtModeleExport(chemin) {
    var seq = app.project.activeSequence, id = seq.sequenceID;
    try {
        app.enableQE();
        var r = app.project.rootItem, vus = {}, i;
        for (i = 0; i < r.children.numItems; i++) vus[r.children[i].nodeId] = 1;
        qe.project.newTransparentVideo(Number(seq.frameSizeHorizontal), Number(seq.frameSizeVertical), Number(seq.timebase), 1, 1);
        var it = null; for (i = 0; i < r.children.numItems; i++) if (!vus[r.children[i].nodeId]) it = r.children[i];
        if (!it) return "ERR:Vidéo transparente non créée.";
        it.name = rtNomModele(seq);
        app.project.createNewSequenceFromClips("RED_TMP", [it], app.project.rootItem);
        var tmp = app.project.activeSequence; if (tmp.name !== "RED_TMP") return "ERR:Séquence temporaire non créée.";
        tmp.exportAsProject(chemin);
        app.project.deleteSequence(tmp);
        var poub = r.createBin("RED_TMP_BIN"); it.moveBin(poub); poub.deleteBin();
        rtRetour(id);
        return "OK:" + rtNomModele(app.project.activeSequence);
    } catch (e) { rtRetour(id); return "ERR:" + e.toString() + " (ligne " + e.line + ")"; }
}
function rtRetour(id) { for (var i = 0; i < app.project.sequences.numSequences; i++) if (app.project.sequences[i].sequenceID === id) { app.project.activeSequence = app.project.sequences[i]; return; } }
function rtModeleImport(chemin) {
    var seq = app.project.activeSequence, id = seq.sequenceID, nom = rtNomModele(seq);
    try {
        var b = rtDossier(true);
        app.project.importFiles([chemin], true, b, false);
        function cherche(d) { for (var i = d.children.numItems - 1; i >= 0; i--) { var c = d.children[i]; if (c.type === 2) cherche(c); else if (c.isSequence() && c.name === "RED_TMP") { for (var k = app.project.sequences.numSequences - 1; k >= 0; k--) if (app.project.sequences[k].projectItem.nodeId === c.nodeId) { app.project.deleteSequence(app.project.sequences[k]); break; } } else if (c.name === nom && d !== b) c.moveBin(b); } }
        cherche(b);
        var r = app.project.rootItem; for (var j = r.children.numItems - 1; j >= 0; j--) if (r.children[j].name === nom) r.children[j].moveBin(b);
        rtRetour(id);
        return rtModele(app.project.activeSequence) ? "OK" : "ERR:Calque modèle introuvable après import.";
    } catch (e) { rtRetour(id); return "ERR:" + e.toString() + " (ligne " + e.line + ")"; }
}

// recent = au moment de poser : ne remplace que la transition de cette coupe, pas un thème long commencé avant.
// Sans recent : si plusieurs calques se superposent, enlève seulement le dernier commencé.
// Un calque qui démarre avant une AUTRE coupe située entre lui et celle-ci appartient à cette autre coupe : on n'y touche pas.
function rtAutreCoupe(seq, y, x, im) {
    for (var t = 0; t < seq.videoTracks.numTracks; t++) for (var i = 0; i < seq.videoTracks[t].clips.numItems; i++) {
        var c = seq.videoTracks[t].clips[i], d = Number(c.start.ticks);
        if (d >= y - im / 2 && d < x - im / 2 && c.name.indexOf("RED ") !== 0 && !rtAdj(c)) return true;
    }
    return false;
}
function rtEnleve(coupeTicks, recent) {
    try {
        var seq = app.project.activeSequence, im = Number(seq.timebase), x = Number(coupeTicks), n = 0, der = null;
        for (var t = 0; t < seq.videoTracks.numTracks; t++) for (var i = seq.videoTracks[t].clips.numItems - 1; i >= 0; i--) {
            var c = seq.videoTracks[t].clips[i]; if (!rtEstRed(c)) continue;
            if (Number(c.start.ticks) <= x + im / 2 && Number(c.end.ticks) > x + im / 2) { if (recent) { if (x - Number(c.start.ticks) < RT_TICKS * 0.6 && !rtAutreCoupe(seq, Number(c.start.ticks), x, im)) { c.remove(false, false); n++; } } else if (!der || Number(c.start.ticks) > Number(der.start.ticks)) der = c; }
        }
        if (der) { der.remove(false, false); n = 1; }
        return "OK:" + n;
    } catch (e) { return "ERR:" + e.toString(); }
}

// Le calque RED sélectionné sur la timeline (un seul), pour reprendre ses réglages dans le panneau.
function rtSelection() {
    try {
        var seq = app.project.activeSequence, S = seq ? seq.getSelection() : null, der = null, n = 0, i, t, k;
        for (i = 0; S && i < S.length; i++) if (S[i] && rtEstRed(S[i])) { der = S[i]; n++; }
        if (n !== 1) return rtJson({ n: n });
        for (t = 0; t < seq.videoTracks.numTracks; t++) for (k = 0; k < seq.videoTracks[t].clips.numItems; k++) {
            var c = seq.videoTracks[t].clips[k];
            if (c.nodeId === der.nodeId) return rtJson({ n: 1, id: seq.sequenceID, nom: c.name, start: String(c.start.ticks), piste: t, im: Number(seq.timebase) });
        }
        return rtJson({ n: 0 });
    } catch (e) { return rtJson({ n: 0, err: e.toString() }); }
}

// D = {cible, piste, de, a, fps, nom, effets:[{n, fixe:[[prop,val]], anim:[[prop,[[image,val]...]]]}]}
function rtPose(D) {
    var cl = null;
    try {
        var seq = app.project.activeSequence, im = Number(seq.timebase), cible = Number(D.cible), i, j, k;
        if (D.seq && D.seq !== seq.sequenceID) return "ERR:La séquence a changé : double-clique sur la transition.";
        var m = rtModele(seq); if (!m) return "ERR:Calque modèle absent."; // vérifié avant d'enlever l'ancienne
        app.enableQE();
        var dispo = qe.project.getVideoEffectList(), noms = {}, L = [];
        for (i = 0; i < dispo.length; i++) noms[(typeof dispo[i] === "string") ? dispo[i] : dispo[i].name] = 1;
        for (i = 0; i < D.effets.length; i++) {
            var q = RT_FX[D.effets[i].n][1], ok = null; for (j = 0; j < q.length && !ok; j++) if (noms[q[j]]) ok = q[j];
            if (!ok) return "ERR:Effet absent de ce Premiere : " + q[0]; L.push(ok);
        }
        var vieux = null; // calque précis qu'on est en train de modifier
        if (D.ancien && seq.videoTracks.numTracks > D.ancien.piste) { var va = seq.videoTracks[D.ancien.piste].clips; for (i = 0; i < va.numItems; i++) if (String(va[i].start.ticks) === String(D.ancien.start) && rtEstRed(va[i])) vieux = va[i]; }
        if (vieux) vieux.remove(false, false); else rtEnleve(D.cible, true);
        var t0 = cible + D.de * im, t1 = cible + D.a * im, piste = -1;
        // Au-dessus de tout ce qu'il croise (plans, images, titres, autres calques), entier. Un calque qu'on règle garde sa piste si elle est libre.
        function prise(t) { var C = seq.videoTracks[t].clips; for (var z = 0; z < C.numItems; z++) if (Number(C[z].start.ticks) < t1 - im / 2 && Number(C[z].end.ticks) > t0 + im / 2) return true; return false; }
        function ouverte(t) { var v = seq.videoTracks[t]; return !v.isLocked() && !v.isMuted(); }
        var haut = D.piste; for (var t = D.piste + 1; t < seq.videoTracks.numTracks; t++) if (prise(t)) haut = t;
        if (vieux && D.ancien.piste > D.piste && D.ancien.piste < seq.videoTracks.numTracks && ouverte(D.ancien.piste) && !prise(D.ancien.piste)) piste = D.ancien.piste;
        for (t = haut + 1; t < seq.videoTracks.numTracks && piste < 0; t++) if (ouverte(t)) piste = t;
        if (piste < 0) {
            var nb = seq.videoTracks.numTracks; qe.project.getActiveSequence().addTracks(1, nb, 0);
            if (seq.videoTracks.numTracks <= nb) return "ERR:Ajoute une piste vidéo libre au-dessus."; piste = nb;
        }
        m.setInPoint(0, 4); m.setOutPoint((t1 - t0) / RT_TICKS, 4);
        var trk = seq.videoTracks[piste]; trk.overwriteClip(m, rtT(t0));
        for (k = 0; k < trk.clips.numItems; k++) if (Math.abs(Number(trk.clips[k].start.ticks) - t0) < im / 2) cl = trk.clips[k];
        if (!cl) return "ERR:Calque non posé.";
        if (Math.abs(Number(cl.end.ticks) - t1) > im / 2) cl.end = rtT(t1);
        cl.name = D.nom;
        var qt = qe.project.getActiveSequence().getVideoTrackAt(piste), qc = null;
        for (k = 0; k < qt.numItems; k++) { var x = qt.getItemAt(k); if (x && x.type === "Clip" && String(x.start.ticks) === String(cl.start.ticks)) { qc = x; break; } }
        if (!qc) { cl.remove(false, false); return "ERR:Calque introuvable."; }
        for (i = 0; i < L.length; i++) qc.addVideoEffect(qe.project.getVideoEffectByName(L[i]));
        var N = L.length, base = cl.inPoint.seconds, nk = 0;
        for (i = 0; i < N; i++) {
            var e = D.effets[i], comp = cl.components[2 + N - 1 - i];
            if (!comp || comp.matchName !== RT_FX[e.n][0]) { cl.remove(false, false); return "ERR:Ordre des effets inattendu (" + e.n + ")."; }
            for (j = 0; j < e.fixe.length; j++) { var v = e.fixe[j][1]; comp.properties[e.fixe[j][0]].setValue(v === "oui" ? true : (v === "non" ? false : v), false); }
            for (j = 0; j < e.anim.length; j++) {
                var p = comp.properties[e.anim[j][0]], K = e.anim[j][1];
                if (K.length === 1) { p.setValue(K[0][1], false); continue; }
                p.setTimeVarying(true);
                for (k = 0; k < K.length; k++) { var tk = new Time(); tk.seconds = base + (K[k][0] - D.de) / D.fps; p.addKey(tk); p.setValueAtKey(tk, K[k][1], false); nk++; }
            }
        }
        // Il reste sélectionné : c'est lui que les curseurs modifient.
        try { var S = seq.getSelection(); for (i = 0; S && i < S.length; i++) S[i].setSelected(false, false); cl.setSelected(true, true); } catch (e4) {}
        return "OK:" + nk + "/" + piste + "/" + cl.start.ticks;
    } catch (e) { try { if (cl) cl.remove(false, false); } catch (e3) {} return "ERR:" + e.toString() + " (ligne " + e.line + ")"; }
}

// Aperçu : une image avant et une après la coupe, prises hors de la zone de transition ; la tête de lecture revient à sa place.
function rtImages(dossier) {
    var seq = app.project.activeSequence, retour = null, caches = [];
    function fin() { for (var z = 0; z < caches.length; z++) caches[z].disabled = false; if (retour !== null) seq.setPlayerPosition(String(retour)); }
    try {
        var I = eval("(" + rtInfo() + ")"); if (I.err) return "ERR:" + I.err; if (!I.coupe) { if (I.sousPiste < 0) return "ERR:pas de plan"; I.coupe = I.pos; }
        for (var t = 0; t < seq.videoTracks.numTracks; t++) for (var k = 0; k < seq.videoTracks[t].clips.numItems; k++) { var c = seq.videoTracks[t].clips[k]; if (rtEstRed(c) && !c.disabled && Math.abs(Number(c.start.ticks) - Number(I.coupe)) < RT_TICKS * 20) { c.disabled = true; caches.push(c); } }
        app.enableQE(); retour = seq.getPlayerPosition().ticks;
        var im = Number(seq.timebase), x = Number(I.coupe), q = qe.project.getActiveSequence();
        var P = [x - im * Math.max(1, Math.min(Math.round(I.fps * .28), I.avant - 1)), x + im * Math.max(0, Math.min(Math.round(I.fps * .8), I.apres - 2))];
        if (I.avant < 1) P[0] = P[1];
        for (var i = 0; i < 2; i++) { seq.setPlayerPosition(String(Math.round(P[i]))); q.exportFramePNG(q.CTI.timecode, dossier + "/red-apercu-" + (i ? "b" : "a")); }
        fin();
        return "OK";
    } catch (e) { fin(); return "ERR:" + e.toString(); }
}
