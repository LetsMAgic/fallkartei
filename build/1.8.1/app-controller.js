/* fallkartei-build:1.8.1 */
import {
  APP_VERSION, ARCHIVE_CATEGORIES, ARCHIVE_GROUPS, AVAILABILITY_LABELS, episodeCategory, episodeCategoryLabel, episodeGroup, episodeAvailability, storyKey, knownStoryKeys, matchesDiscovery, matchesArchiveGroup, matchesEpisodeCollection, matchesEpisodeTags, normalizeTagFilter, recommendableEpisode, STREAMING_SERVICES, appState, RATING_LABELS, RATING_ORDER, activityCount, addListen, availableEpisode, beginArchiveDebugSession, completionEligibleEpisode,
  annualListeningStats, authorNames, matchesAuthor, displayEpisodeDescription, releaseHighlights, cleanProfileName, completionPercent, mergeFavoriteSlots, syncUser, flushUser, commitUserChange, commitPersonalAction, userWriteEpoch, conflictError, setListMembership, moveListMember, noteConflictRevision, hasVolatileRecovery, recoverPersonalData, clearRecoveryData, recoverLegacyData, pendingRecovery, emergencyExportSnapshots, retryPendingRecovery, discardRecoveryDraft, resolveNoteConflict, downloadBlob, esc, formatDate, formatDuration, formatRelativeDate, getArchiveCode, getEpisode, loadUser, nowIso, persistFilters,
  endArchiveDebugSession, normalizeText, profileInitials, profileRatingCount, removeListen, restoreRemovedListen, undoUserChange, listenTotals, hearingRevision, resetRuntimeState, saveUser, setArchiveShareStyle, setHeard, setNote, setRating, setStoredFilters,
  unlockArchiveDossier, unlockFourthQuestionMark,
} from './core.js';
import { coverCandidates, lookupEpisodeArtwork, catalogValidation, clearCatalogCache, loadCatalog, moodMatches, refreshMetadata, refreshPublishedCatalog, refreshRockyRankings, searchScore, timeMatches } from './catalog.js';
import {
  adjustFeatureFeedbackInUser, buildTasteProfile, chooseRecommendation, feedbackOptions, hideRecommendation, matchPresentation,
  recommendationScore, similarEpisodes, snoozeRecommendation, topProfileInsights,
} from './recommendations.js';
import {
  createPlaylistInUser, curatedPlaylists, generateSmartPlaylist, getPlaylist, editPlaylistInUser, playlistRevision,
  playlistStats, playlistSuggestions, requirePlaylist, resolveCuratedPlaylist, storyRelationsForEpisode,
} from './playlists.js';
import { applyImport, backupPreview, emptyPersonalData, exportBackup, parseBackupText, personalDataRevision } from './backup.js';

const $ = (id) => document.getElementById(id);
function actionEpoch(){return 'data-action-epoch="'+userWriteEpoch()+'"';}
function renderedEpoch(action){return action.dataset.actionEpoch===undefined?undefined:Number(action.dataset.actionEpoch);}
function hearingView(nr){
  return {...listenTotals(appState.user,nr),heard:Boolean(appState.user.episodes[nr]?.heard),
    rating:appState.user.episodes[nr]?.rating??null,revision:hearingRevision(nr),epoch:userWriteEpoch()};
}
function hearingViewAttribute(nr){return 'data-hearing-view="'+esc(JSON.stringify(hearingView(nr)))+'"';}
let detailHearingView=null,quickHearingView=null;
function renderedHearingView(action){
  return action.closest('#episodeDialog')?detailHearingView:JSON.parse(action.dataset.hearingView);
}
const $$ = (selector,root=document) => [...root.querySelectorAll(selector)];
const symbols = { minus:'−',neutral:'0',plus:'+',super:'★' };
let toastTimer, toastActionToken=0, confirmResolver, noteTimer, pendingWorker, reloadingForUpdate = false, updateRequested = false, updateRequestTimer = null, smartPlaylistBusy = false, profileEditorReturn = 'profile';
let achievementChecksEnabled=false,archiveCheckQueued=false,archiveBadgeTapCount=0,archiveBadgeTapTimer,settingsSecretTapCount=0,settingsSecretTimer;
const dialogStack=[];
const ARCHIVE_DEBUG_PASSWORD='AKTE100';
const RELEASE_NOTES={
  '1.8.1':{title:'Automatische Katalogpflege',intro:'Neue Folgen werden automatisch nachgeführt.',items:[['Sammlung','Nur die nächste bestätigte Ankündigung mit Cover und Datum.'],['Katalog','Neue Folgen und verfügbare Metadaten werden automatisch nachgeführt.']]},
  '1.8.0':{title:'Design & Experience',intro:'Ruhigere Ansichten und einheitlichere Bedienung.',items:[['Oberfläche','Einheitliche Navigation, feinere Übergänge und kompakte Schnellfilter.'],['Entdecken','Cover-Vorschauen für Empfehlungen und Sammlungen.'],['Streaming','Auf Wunsch nur den bevorzugten Dienst anzeigen.'],['Wiederentdecken','Persönliche Sammlungen nach Hörverlauf und Bewertungen; weitere Themenlisten aus den Tags.'],['Bedienung','Neuerscheinungen auf der Startseite, Hell-, Dunkel- und Systemmodus sowie optional reduzierte Animationen.'],['Hörprofil','Jahresrückblick mit Monatsübersicht und eigenem Bildexport.'],['Fallakten','Individuelle Cover-Atmosphäre, animierte Zufallsakte und aufgeräumte Ankündigungen.']]},
  '1.7.5':{title:'Kompaktere Rankings',intro:'Deine persönlichen Empfehlungen stehen noch direkter im Mittelpunkt.',items:[['Ranking','Weniger Erklärungstext, mehr Platz für Folgen.']]},
  '1.7.4':{title:'Wiederherstellung im Detail',intro:'Konfliktfreie Änderungen können separat gesichert werden.',items:[['Wiederherstellung','Nur ungelöste Änderungsfelder bleiben im Restentwurf.'],['Übersicht','Vollständige Konfliktdetails und verständlichere Hinweise zu alten Sicherungen.']]},
  '1.7.3':{title:'Sichere Wiederherstellung',intro:'Neuere gespeicherte Änderungen sind vor älteren Entwürfen geschützt.',items:[['Wiederherstellung','Konflikte werden vor dem Speichern geprüft.'],['Stabilität','Abgebrochene Speichertransaktionen werden verständlich gemeldet.']]},
  '1.7.2':{title:'Zuverlässige Datentransaktionen',intro:'Persönliche Daten werden erst nach erfolgreicher Speicherung übernommen.',items:[['Sicherheit','Import und Reset werden atomar übernommen oder vollständig abgebrochen.'],['Konflikte','Neuere Notizfassungen bleiben bei einer veralteten Auswahl geschützt.'],['Bedienung','Verbesserte Validierung und kompaktere Hinweise.']]},
  '1.7.1':{title:'Datensicherheit und Zuverlässigkeit',intro:'Robustere Migration, parallele Bearbeitung und Updateprüfung.',items:[['Daten','Ein eigenständiger Datenspeicher schützt neue Änderungen vor alten Versionen.'],['Listen','Unabhängige Ergänzungen und Favoritenplätze werden getrennt zusammengeführt.'],['Bedienung','Kleine Korrekturen bei Anzeigen und Rückmeldungen.']]},
  '1.7.0':{title:'Quality & Reliability',intro:'Zuverlässigere Datenspeicherung, klarere Bedienung und stabilere Aktualisierungen.',items:[['Deine Daten','Notizen, Verlauf und Sicherungen werden robuster verarbeitet.'],['Suche & Profil','Präzisere Suche, korrekte Fortschrittswerte und aussagekräftigere Favoriten.'],['Bedienung','Verbesserte Ansichten auf kleinen Displays, besserer Fokus und Bildexport.']]},
  '1.6.13':{title:'Hörprofil in HD',intro:'Schärfere Statistikbilder und eine konsistente Geschmacksanzeige.',items:[['Figuren','Serien-Stammfiguren werden nicht als persönliche Vorliebe gewertet.'],['HD-Export','Doppelte Pixelauflösung, Auswahl hochwertiger Cover und verfeinerte Typografie.'],['Fortschritt','Adventskalender und weitere Specials werden getrennt angezeigt.']]},
  '1.6.12':{title:'Hörprofil-Feinschliff',intro:'Klarere Vorlieben, sauber ausgerichtete Cover und ein ruhigeres Statistikbild.',items:[['Geschmack','Handlungsrelevante Figuren und spezifische Themen werden bevorzugt.'],['Cover','Quadratische Darstellung und ausreichend Abstand zum Titel.'],['Statistikbild','Konsistente Farben, verständlicher Fortschritt und verbesserte Abstände.']]},
  '1.6.11':{title:'Dein Hörprofil im neuen Look',intro:'Persönlichere Empfehlungen und ein neu gestaltetes Statistikbild.',items:[['Figuren','Wiederkehrende Figuren werden aus vorhandenen Besetzungsdaten erkannt.'],['Hörprofil','Getrennte Sammlungsfortschritte und aussagekräftige Statistiken.'],['Profilbild','Cover deiner Favoriten, Bewertungsverteilung und ein flexibles Layout.']]},
  '1.6.10':{title:'Originale Online-Inhaltsangaben',intro:'Der gesamte Katalog nutzt verfügbare vollständige Online-Beschreibungen.',items:[['Metadaten','Hauptreihe, Specials, Kurzgeschichten und DiE DR3i bevorzugen die vollständige Beschreibung aus der Quelle.'],['Andere Fassungen','Die Beschreibung der Originalgeschichte bleibt maßgeblich.'],['Offline','Die vorhandenen Texte bleiben als Ersatz erhalten, wenn keine Online-Beschreibung verfügbar ist.']]},
  '1.6.9':{title:'Vertraute Detailansicht',intro:'Titel und Kategorie stehen wieder neben dem Cover.',items:[['Detailansicht','Das vertraute Layout mit Titel, Kategorie und Metadaten ist zurück.'],['Inhaltsangabe','Das Dorf der Teufel nutzt die bereitgestellte Originalbeschreibung.'],['Fassungen & Quellen','Die Verbesserungen aus 1.6.8 bleiben erhalten.']]},
  '1.6.8':{title:'Ein Fall, mehrere Fassungen',intro:'Einheitliche Inhaltsangaben, klarere Detailansichten und getrennte Vertonungen.',items:[['Originalfolgen','Gemeinsame Geschichten teilen Beschreibung und Themen.'],['Detailansicht','Andere Fassungen mit Hörstatus und Quellen im Folgenwissen.'],['Empfehlungen','Mehrere Vertonungen zählen als eine Geschichte, Hörspielarten bleiben separat.']]},
  '1.6.7':{title:'Neue Fälle, bessere Empfehlungen',intro:'Dein Geschmack wird anhand von Themen, Hörspielarten und deinen Bewertungen ausgewogener gelernt.',items:[['Specials & Neuvertonungen','Eigenständige Geschichten und alternative Fassungen sind getrennt auswählbar.'],['Persönliche Passung','Normalisierte Merkmale, Tag-Kombinationen und bekannte Geschichten statt vieler identischer Höchstwerte.'],['Katalogqualität','Mehr überprüfte Inhaltsangaben und spezifische Themen.']]},
  '1.6.6':{title:'Archivcover ergänzt',intro:'Zwei weitere historische Einträge erhalten passende Abbildungen.',items:[['Die geheimen Steine','Cover der Zusammenstellung der Teile 1–14.'],['Super-Papagei 2004 Live','Cover der Studio-Neuvertonung als gekennzeichnete Ersatzabbildung.'],['Historische Produktionen','Bei nicht belegten Originalcovern bleiben die bisherigen Platzhalter bestehen.']]},
  '1.6.5':{title:'Archivcover im Originalformat',intro:'Historische Ausgaben werden wie in einer Sammlung präsentiert, ohne die ursprünglichen Bilder zu beschneiden.',items:[['Originalproportionen','Alle Archivcover bleiben vollständig sichtbar, mit einem dezenten dunklen Rahmen.'],['Kleine Scans','In der Übersicht werden kleine Bilder nicht über ihre natürliche Größe vergrößert.'],['Coveransicht','Die Detailansicht und Vergrößerung erhalten dieselben unveränderten Proportionen.']]},
  '1.6.4':{title:'Archivcover & Feinschliff',intro:'Historische Ausgaben erhalten zusätzliche Originalmotive; die Oberfläche wird weiter aufgeräumt.',items:[['Archivcover','28 weitere belegte Coververweise für Schweizer Hörspiele, englische Kassetten, Filmhörspiele und Lesungen.'],['Kompakte Leiste','Sortierung neutral und sauber zentriert.'],['iPhone','Deckender Hintergrund der Kopfzeile statt Unschärfe.']]},
  '1.6.3':{title:'Deine Folgen im Mittelpunkt',intro:'Die Folgenübersicht ist kompakter. Alle erweiterten Filter sind weiterhin verfügbar.',items:[['Kompakte Filterleiste','Sammlung, Filter und Sortierung direkt erreichen.'],['Filter auf Abruf','Kategorie, Verfügbarkeit, Autor, Ära, Jahr und Themen in einem eigenen Fenster.'],['Direktes Feedback','Aktive Filter und die Anzahl passender Folgen auf einen Blick.']]},
  '1.6.2':{title:'Mehr Übersicht, weniger Ballast',intro:'Deine Hörspiele und dein Hörstatus stehen wieder stärker im Mittelpunkt.',items:[['Kompaktere Folgendetails','Besetzung, Figuren und Kapitel lassen sich bei Bedarf aufklappen.'],['Cover','Alternative Bildquellen werden versucht, bevor ein Platzhalter erscheint.'],['Archiv','Nur vorhandene Angaben werden angezeigt.']]},
  '1.6.1':{title:'Sammlung, Archiv & Themen',intro:'Hauptreihe und Specials gehören jetzt in eine gemeinsame Sammlung. Historische Fassungen haben einen eigenen Bereich.',items:[['Sammlung und Archiv','Hauptreihe, Specials und historische Ausgaben getrennt filtern.'],['Themenfilter','Tags mit UND/ODER verbinden; Hauptthemen und Nebenmotive unterscheiden.'],['Psycho-Thriller','Gezielt psychologisch geprägte Fälle finden, auch in Empfehlungen und Smart Playlists.'],['Ausgaben und Verfügbarkeit','Erweiterte Metadaten und Verweise auf andere Fassungen.'],['Bedienung','Filter verbessert; doppeltes Such-X behoben (PR #5 von Tim).']]},
  '1.6.0':{title:'Neu in Version 1.6.0',intro:'Entdecke das erweiterte Hörspielarchiv mit Specials, Planetarium, DiE DR3i, Live-Fällen und weiteren Audioformaten.',items:[['Erweitertes Archiv','dreiTag, Top Secret, Kurzgeschichten, Planetarium, Live-Fälle und weitere Ausgaben sind jetzt getrennt auffindbar.'],['Kategorien','Filtere die Folgen nach Hauptreihe oder Audioformat.'],['Hörfortschritt','Zusätzliche Formate haben einen eigenen Fortschritt; bestehende Archiv-Freischaltungen bleiben erhalten.'],['Katalog','Angekündigte Folgen wurden abgeglichen und verfügbare Metadaten ergänzt.']]},
  '1.5.14':{
    title:'Neu in Version 1.5.14',
    intro:'Deine Listen und Einstellungen lassen sich jetzt übersichtlicher und direkter bedienen – ohne dass deine persönlichen Daten oder die bisherigen Funktionen verändert werden.',
    items:[
      ['Listen übersichtlicher','Eigene Playlists, Essentials und Themen stehen gemeinsam unter Listen. Kuratierte Sammlungen lassen sich auf- und zuklappen.'],
      ['Playlists leichter verwalten','Namen und Beschreibungen direkt bearbeiten und eigene Playlists mit Bestätigung sowie Rückgängig-Funktion löschen. „Passt dazu“ und die Suche bleiben erhalten.'],
      ['Einstellungen aufgeräumt','Kompaktere Diagnose, einheitliche Schließen- und Aktualisierungssymbole und weiterhin sichtbarer Backup-Status.'],
    ],
  },
  '1.5.13':{
    title:'Neu in Version 1.5.13',
    intro:'Das Adventskalender-Hörspiel „O Geisterbaum“ ist jetzt vollständig in der Fallkartei verfügbar.',
    items:[
      ['O Geisterbaum','Das neue Adventskalender-Special ist mit Autor, Hörspielskript, Laufzeit, Sprecherrollen und allen 24 Kapiteln hinterlegt.'],
      ['Cover & Streaming','Das offizielle EUROPA-Cover sowie Spotify, Apple Music, BookBeat und Amazon Music sind direkt verknüpft; weitere Dienste besitzen funktionierende Suchlinks als Fallback.'],
      ['Advent-Reihe','Das Special ergänzt die bestehende Playlist und den Zusammenhang „Advent & Weihnachten“.'],
    ],
  },
  '1.5.12':{
    title:'Neu in Version 1.5.12',
    intro:'Folge 241 „Meister des Lichts“ ist jetzt vollständig in der Fallkartei verfügbar.',
    items:[
      ['Folge 241 vollständig','Finale Folgenbeschreibung, Autor, Laufzeit, Kapitel und Sprecherrollen sind hinterlegt.'],
      ['Streaming komplett','Spotify, Apple Music, BookBeat, Amazon Music, YouTube Music, Deezer und Amazon sind direkt verknüpft.'],
      ['Cover & Katalog','Das finale Cover ist hinterlegt; Folge 241 zählt regulär zum 100-%-Fortschritt.'],
    ],
  },
  '1.5.7':{
    title:'Neu in Version 1.5.7',
    intro:'Version 1.5.7 bündelt wichtige Informationen und Hilfebereiche direkt in der App.',
    items:[
      ['Impressum & Datenschutz','Beide Bereiche sind direkt unter Einstellungen → Rechtliches erreichbar.'],
      ['FAQ & Quellen','Häufige Fragen sowie Quellen- und Rechtehinweise lassen sich direkt aus den Einstellungen öffnen.'],
      ['Update-Hinweise','Wichtige Neuerungen werden nach relevanten Updates kompakt zusammengefasst und bleiben unter „Was ist neu?“ abrufbar.'],
    ],
  },
  '1.5.10':{
    title:'Neu in Version 1.5.10',
    intro:'Version 1.5.10 bringt eine aufgeräumtere Oberfläche und verbessert mehrere Abläufe im Alltag.',
    items:[
      ['Übersichtlichere Oberfläche','Einstellungen, Rankings und weitere Ansichten wurden kompakter und klarer strukturiert.'],
      ['Bewertungen leichter verständlich','Minus, Neutral, Plus und Super werden in der Einführung genauer erklärt. Zusätzlich lassen sich alle bewerteten Folgen gemeinsam filtern.'],
      ['Diverse Verbesserungen und Bugfixes','Mehrere kleinere Fehler wurden behoben und die Stabilität der App verbessert.'],
    ],
  },
  '1.5.11':{
    title:'Neu in Version 1.5.11',
    intro:'Version 1.5.11 hält das Community-Ranking automatisch näher am aktuellen Rocky-Beach-Stand.',
    items:[
      ['Aktuellere Community-Wertungen','Rocky-Beach-Bewertungen und Platzierungen können jetzt automatisch aktualisiert werden, ohne dass dafür eine neue App-Version nötig ist.'],
      ['Originale Platzierungen','Im Community-Ranking wird der von Rocky Beach angegebene Rang verwendet – einschließlich gemeinsamer Plätze bei Gleichständen.'],
      ['Kleiner Feinschliff','Das Einstellungen-Symbol in der Navigation wurde optisch etwas besser an die übrigen Tabs angepasst.'],
    ],
  },
};

function topOpenDialog() {
  for(let index=dialogStack.length-1;index>=0;index--){
    const dialog=$(dialogStack[index]);
    if(dialog?.open) return dialog;
  }
  return null;
}
function mountToastLayer() {
  const node=$('toast');
  if(!node) return;
  const dialog=topOpenDialog();
  const inline=dialog?.classList.contains('sheet-dialog')&&node.dataset.type==='default'&&!node.classList.contains('has-action');
  const target=inline?dialog:dialog||document.body;
  if(inline){const body=dialog.querySelector('.dialog-body');if(body&&node.nextElementSibling!==body)dialog.insertBefore(node,body);else if(!body&&node.parentElement!==target)target.append(node);}
  else if(node.parentElement!==target||node.classList.contains('inline-toast'))target.append(node);
  node.classList.toggle('inline-toast',Boolean(inline));
  node.classList.toggle('in-dialog',Boolean(dialog));
}
function hideToast(token=null) {
  const node=$('toast');
  if(!node) return;
  if(token!==null&&token!==toastActionToken) return;
  node.classList.add('hidden');
  node.classList.remove('has-action');
  if(node.parentElement!==document.body) document.body.append(node);
  node.classList.remove('in-dialog','inline-toast');
}
function toast(message,type='default',action=null) {
  const node=$('toast');
  clearTimeout(toastTimer);
  const token=++toastActionToken;
  node.dataset.type=type;
  node.setAttribute('role',action?'region':'status');
  node.setAttribute('aria-live',action?'off':'polite');
  node.innerHTML=`<span>${esc(message)}</span>${action?`<button type="button" data-toast-action>${esc(action.label||'Rückgängig')}</button>`:''}`;
  node.classList.toggle('has-action',Boolean(action));
  mountToastLayer();
  node.classList.remove('hidden');

  if(action) {
    node.querySelector('[data-toast-action]')?.addEventListener('click',async()=>{
      if(token!==toastActionToken) return;
      toastActionToken+=1;
      clearTimeout(toastTimer);
      hideToast();
      await action.run?.();
    },{once:true});
  }

  toastTimer=setTimeout(()=>hideToast(token),action?6000:2700);
}
function reversibleUserAction(message,snapshot,{detailNr=null,playlistId=null,removal=null,committedAfter=null,epoch}={}) {
  toast(message,'default',{
    label:'Rückgängig',
    run:async()=>{
      // Vor renderAll() sichern, solange der existierende Dialoginhalt noch
      // unverändert im DOM steht.
      const preserveDetail=Boolean(
        detailNr
        && $('episodeDialog')?.open
        && Number(appState.detailNr)===Number(detailNr)
      );
      const detailScroll=preserveDetail
        ?$('episodeDialogBody')?.scrollTop||0
        :0;

      try{
        if(removal)await restoreRemovedListen(removal);
        else await undoUserChange(committedAfter,snapshot,{epoch});
      }catch(error){
        await syncUser().catch(console.error);
        renderAll();
        if(detailNr&&$('episodeDialog')?.open)renderEpisodeDetail(detailNr,{preserveScroll:true});
        toast(error.message||'Rückgängig fehlgeschlagen. Gespeicherte Daten bleiben erhalten.','warning');
        return;
      }
      setStoredFilters();
      renderAll();

      if(preserveDetail) {
        // renderEpisodeDetail liest normalerweise selbst die aktuelle Position.
        // Nach renderAll() setzen wir die vorher gesicherte Position deshalb
        // kurz auf den bestehenden Scrollport zurück und rendern dann erhaltend.
        const body=$('episodeDialogBody');
        if(body) body.scrollTop=detailScroll;
        renderEpisodeDetail(detailNr,{preserveScroll:true});
      } else if(detailNr&&$('episodeDialog')?.open) {
        renderEpisodeDetail(detailNr);
      }

      if(playlistId&&$('playlistDialog')?.open&&getPlaylist(playlistId)) renderPlaylistDetail(playlistId);
      toast('Rückgängig gemacht.');
    },
  });
}
function resetSheetPosition(dialog) {
  if (!dialog) return;
  dialog.classList.remove('is-dragging','is-resetting','is-dismissing');
  dialog.style.removeProperty('transform');
  dialog.style.removeProperty('--sheet-drag-progress');
}
function openDialog(id) {
  const dialog=$(id);
  if (!dialog) return;
  if(!$('toast')?.classList.contains('has-action')&&$('toast')?.dataset.type==='default')hideToast();
  resetSheetPosition(dialog);
  dialog.tabIndex=-1;

  const existingIndex=dialogStack.indexOf(id);
  if(existingIndex>=0) dialogStack.splice(existingIndex,1);

  if (!dialog.open) dialog.showModal();
  dialogStack.push(id);
  document.documentElement.classList.add('dialog-open');

  if(!$('toast')?.classList.contains('hidden')) mountToastLayer();

  requestAnimationFrame(()=>{
    if (!dialog.open) return;
    try { dialog.focus({preventScroll:true}); }
    catch { dialog.focus(); }
  });
}
let externalRefreshPending=false;
function closeDialog(id,{fromHistory=false}={}) {
  const dialog=$(id);
  if (dialog?.open) dialog.close();
  resetSheetPosition(dialog);

  let index=dialogStack.lastIndexOf(id);
  while(index>=0){
    dialogStack.splice(index,1);
    index=dialogStack.lastIndexOf(id);
  }

  if(id==='episodeDialog'&&!fromHistory&&episodeFromHash()){if(history.state?.fkDetail)history.back();else history.replaceState(null,'',appState.page==='home'?'./':`#${appState.page}`);}
  if (!$$('dialog[open]').length){document.documentElement.classList.remove('dialog-open');if(externalRefreshPending){externalRefreshPending=false;queueMicrotask(()=>{renderAll();syncUser().catch(console.error);});}}

  if(!$('toast')?.classList.contains('hidden')) mountToastLayer();
}
function dismissSheet(dialog) {
  if (!dialog?.open || dialog.classList.contains('is-dismissing')) return;
  dialog.classList.remove('is-dragging','is-resetting');
  dialog.classList.add('is-dismissing');
  dialog.style.setProperty('--sheet-drag-progress','1');
  dialog.style.transform='translateY(calc(100% + 28px))';
  window.setTimeout(()=>closeDialog(dialog.id),180);
}
function setupSheetInteractions() {
  $$('.sheet-dialog').forEach((dialog)=>{
    if (dialog.dataset.sheetInteractions==='ready') return;
    dialog.dataset.sheetInteractions='ready';

    const isOutsideSheet=(clientX,clientY)=>{
      const rect=dialog.getBoundingClientRect();
      return clientX<rect.left||clientX>rect.right||clientY<rect.top||clientY>rect.bottom;
    };
    const dismissFromBackdrop=(target,clientX,clientY)=>{
      if (target!==dialog||!dialog.open||!Number.isFinite(clientX)||!Number.isFinite(clientY)) return;
      if (isOutsideSheet(clientX,clientY)) dismissSheet(dialog);
    };

    dialog.addEventListener('click',(event)=>{
      dismissFromBackdrop(event.target,event.clientX,event.clientY);
    });
    dialog.addEventListener('pointerdown',(event)=>{
      if (event.pointerType==='touch') return;
      dismissFromBackdrop(event.target,event.clientX,event.clientY);
    });
    dialog.addEventListener('touchend',(event)=>{
      const touch=event.changedTouches?.[0];
      if (touch) dismissFromBackdrop(event.target,touch.clientX,touch.clientY);
    },{passive:true});

    dialog.addEventListener('close',()=>{
      resetSheetPosition(dialog);
      if (!$$('dialog[open]').length) document.documentElement.classList.remove('dialog-open');
    });

    const handle=dialog.querySelector('.dialog-handle');
    if (!handle) return;

    let dragType=null,dragId=null,startY=0,lastY=0,startTime=0;
    let touchTrackId=null,touchStartX=0,touchStartY=0,touchStartAtTop=false,touchLocked='none',touchTarget=null;

    const isInteractive=(target)=>Boolean(target?.closest?.('button, a, input, select, textarea, [role="button"], [contenteditable="true"]'));
    const isDialogScrolledToTop=(target)=>{
      let element=target instanceof Element?target:null;
      while(element&&element!==dialog&&element!==document.body){
        if(element.scrollTop>1) return false;
        element=element.parentElement;
      }
      for(const scrollable of dialog.querySelectorAll('.dialog-body')){
        if(scrollable.scrollTop>1) return false;
      }
      return true;
    };
    const resetTouchTracking=()=>{
      touchTrackId=null;
      touchStartX=0;
      touchStartY=0;
      touchStartAtTop=false;
      touchLocked='none';
      touchTarget=null;
    };

    const beginDrag=(type,id,clientY)=>{
      if (!dialog.open||dragType!==null||!Number.isFinite(clientY)) return false;
      dragType=type;
      dragId=id;
      startY=lastY=clientY;
      startTime=performance.now();
      dialog.classList.remove('is-resetting','is-dismissing');
      dialog.classList.add('is-dragging');
      return true;
    };

    const moveDrag=(clientY)=>{
      if (dragType===null||!Number.isFinite(clientY)) return;
      lastY=clientY;
      const distance=Math.max(0,clientY-startY);
      const range=Math.max(150,Math.min(260,dialog.getBoundingClientRect().height*.34));
      const progress=Math.min(1,distance/range);
      dialog.style.setProperty('--sheet-drag-progress',String(progress));
      dialog.style.transform=`translate3d(0,${distance}px,0)`;
    };

    const finishDrag=(clientY,cancelled=false)=>{
      if (dragType===null) return;
      const endY=Number.isFinite(clientY)?clientY:lastY;
      const distance=Math.max(0,endY-startY);
      const duration=Math.max(1,performance.now()-startTime);
      const velocity=distance/duration;
      dragType=null;
      dragId=null;

      if (!cancelled&&(distance>=72||(distance>=34&&velocity>=0.5))) {
        dismissSheet(dialog);
        return;
      }

      dialog.classList.remove('is-dragging');
      dialog.classList.add('is-resetting');
      dialog.style.setProperty('--sheet-drag-progress','0');
      dialog.style.transform='translate3d(0,0,0)';
      window.setTimeout(()=>resetSheetPosition(dialog),190);
    };

    /* Maus und Stift bleiben bewusst am Griff: auf Desktop kein Drag aus Inhalten. */
    handle.addEventListener('pointerdown',(event)=>{
      if (event.pointerType==='touch'||(event.pointerType==='mouse'&&event.button!==0)) return;
      if (!beginDrag('pointer',event.pointerId,event.clientY)) return;
      handle.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    handle.addEventListener('pointermove',(event)=>{
      if (dragType!=='pointer'||dragId!==event.pointerId) return;
      moveDrag(event.clientY);
      event.preventDefault();
    });
    handle.addEventListener('pointerup',(event)=>{
      if (dragType==='pointer'&&dragId===event.pointerId) finishDrag(event.clientY);
    });
    handle.addEventListener('pointercancel',(event)=>{
      if (dragType==='pointer'&&dragId===event.pointerId) finishDrag(event.clientY,true);
    });
    handle.addEventListener('lostpointercapture',(event)=>{
      if (dragType==='pointer'&&dragId===event.pointerId) finishDrag(lastY,true);
    });

    /* Mobile: am Griff sofort ziehen; im restlichen Sheet erst nach erkannter
       Abwärtsgeste und nur, wenn der Inhalt wirklich ganz oben steht. */
    dialog.addEventListener('touchstart',(event)=>{
      if(event.touches.length!==1){
        resetTouchTracking();
        return;
      }
      const touch=event.touches[0];
      const target=event.target;

      if(target===dialog&&isOutsideSheet(touch.clientX,touch.clientY)){
        resetTouchTracking();
        return;
      }

      touchTrackId=touch.identifier;
      touchStartX=touch.clientX;
      touchStartY=touch.clientY;
      touchTarget=target;
      touchLocked='none';
      touchStartAtTop=isDialogScrolledToTop(target);

      if(target?.closest?.('.dialog-handle')){
        if(beginDrag('touch',touch.identifier,touch.clientY)&&event.cancelable) event.preventDefault();
        return;
      }

      /* Formulare, Links und Buttons dürfen ihre native Touch-Bedienung behalten. */
      if(isInteractive(target)) touchLocked='scroll';
    },{passive:false});

    dialog.addEventListener('touchmove',(event)=>{
      if(dragType==='touch'){
        const touch=Array.from(event.touches).find((item)=>item.identifier===dragId);
        if(!touch) return;
        moveDrag(touch.clientY);
        if(event.cancelable) event.preventDefault();
        return;
      }

      if(touchTrackId===null||touchLocked==='scroll') return;
      const touch=Array.from(event.touches).find((item)=>item.identifier===touchTrackId);
      if(!touch) return;

      const deltaX=touch.clientX-touchStartX;
      const deltaY=touch.clientY-touchStartY;
      const absX=Math.abs(deltaX);
      const absY=Math.abs(deltaY);

      /* Erst nach einigen Pixeln entscheiden, damit Taps unverändert bleiben. */
      if(absX<7&&absY<7) return;
      if(absX>absY||deltaY<=0){
        touchLocked='scroll';
        return;
      }

      const canDrag=touchStartAtTop&&!isInteractive(touchTarget)&&isDialogScrolledToTop(touchTarget);
      if(!canDrag){
        touchLocked='scroll';
        return;
      }

      touchLocked='drag';
      if(beginDrag('touch',touch.identifier,touchStartY)){
        moveDrag(touch.clientY);
        if(event.cancelable) event.preventDefault();
      }
    },{passive:false});

    dialog.addEventListener('touchend',(event)=>{
      if(dragType==='touch'){
        const touch=Array.from(event.changedTouches).find((item)=>item.identifier===dragId);
        finishDrag(touch?.clientY??lastY);
        if(event.cancelable) event.preventDefault();
      }
      resetTouchTracking();
    },{passive:false});

    dialog.addEventListener('touchcancel',(event)=>{
      if(dragType==='touch'){
        const touch=Array.from(event.changedTouches).find((item)=>item.identifier===dragId);
        finishDrag(touch?.clientY??lastY,true);
      }
      resetTouchTracking();
    },{passive:true});
  });
}
function confirmAction({title,text,accept='Bestätigen',danger=true,eyebrow='Bestätigen'}) {
  $('confirmEyebrow').textContent=eyebrow; $('confirmTitle').textContent=title; $('confirmText').textContent=text; $('confirmAccept').textContent=accept;
  $('confirmAccept').classList.toggle('danger',danger); $('confirmAccept').classList.toggle('primary',!danger); openDialog('confirmDialog');
  return new Promise((resolve)=>{confirmResolver=resolve;});
}
function confirmHearingClear(view){
  return confirmAction({title:'Wieder auf ungehört setzen?',
    text:`Alle ${view.total} Hörvorgänge (${view.dated} datiert, ${view.undated} ohne Datum) werden entfernt.${view.rating?' Deine Bewertung wird ebenfalls entfernt.':''} Notiz und Playlists bleiben erhalten.`,
    accept:'Auf ungehört setzen'});
}
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve,milliseconds));
const waitForPaint = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
function setSmartPlannerButtonLoading(loading) {
  const button=$('createSmartPlaylist'); if (!button) return;
  button.disabled=loading; button.classList.toggle('is-loading',loading); button.setAttribute('aria-busy',String(loading));
  button.innerHTML=loading?'<span class="button-spinner" aria-hidden="true"></span><span>Vorschläge werden gesucht …</span>':'Vorschläge anzeigen';
}
function renderSmartPlaylistLoading(regenerate=false) {
  $('smartPlaylistDialogTitle').innerHTML=`<span class="eyebrow">Smart Playlist</span><h2>${regenerate?'Neue Kombination':'Passende Folgen'} wird gesucht</h2>`;
  $('smartPlaylistPreview').setAttribute('aria-busy','true');
  $('smartPlaylistPreview').innerHTML=`<div class="smart-loading" role="status" aria-live="polite"><span class="smart-loading-spinner" aria-hidden="true"></span><strong>${regenerate?'Andere Folgen werden zusammengestellt':'Dein Vorschlag wird zusammengestellt'}</strong><p>Die Fallkartei prüft Laufzeit, Filter, Zusammenhänge und persönliche Passung.</p></div>`;
}
function streamingOptions(episode) {
  if(episode?.catalogOnly||!availableEpisode(episode))return [];
  const links=episode?.streamingLinks||{};
  return STREAMING_SERVICES.map((service)=>({ ...service, url:links[service.id]||episode?.[`${service.id}Url`]||'' })).filter((service)=>service.url);
}
function preferredStreaming(episode,service=appState.user.settings.preferredService) {
  const options=streamingOptions(episode);
  return options.find((entry)=>entry.id===service)||options[0]||null;
}
function streamingUrl(episode,service=appState.user.settings.preferredService) { return preferredStreaming(episode,service)?.url||''; }
function streamingName(url) {
  const host=String(url||'').toLowerCase();
  if(host.includes('music.apple.com'))return'Apple Music'; if(host.includes('bookbeat'))return'BookBeat'; if(host.includes('music.amazon'))return'Amazon Music';
  if(host.includes('music.youtube'))return'YouTube Music'; if(host.includes('deezer'))return'Deezer'; if(host.includes('amazon.'))return'Amazon'; return'Spotify';
}
function episodeTypeLabel(episode) {
  return episodeGroup(episode)==='remakes'?(episodeCategory(episode)==='remake'?'Neuvertonung':'Neuvertonung · '+episodeCategoryLabel(episode)):episode?.collection==='main'?`Folge ${episode.nr}`:(episode?.displayNumber||episodeCategoryLabel(episode));
}
function episodeTitle(episode) {
  return episode.nr>=10000 ? `${episodeCategoryLabel(episode)} · ${episode.titel}` : `${episode.nr} · ${episode.titel}`;
}
function metaLine(episode) { return [episode.collection!=='main'?episodeCategoryLabel(episode):null,episode.author,episode.durationMin?formatDuration(episode.durationMin):null,episode.featuredCharacters?.[0],episode.year].filter(Boolean).map(esc).join(' · '); }
function statusOf(nr) { return appState.user.episodes?.[nr] || {}; }
function cloneValue(value) { return value == null ? value : JSON.parse(JSON.stringify(value)); }
function pinIcon(pinned) {
  return pinned
    ? `<svg class="pin-icon filled" viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>`
    : `<svg class="pin-icon outline" viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>`;
}
function ratingButtons(nr,current,compact=false) { if(episodeAvailability(getEpisode(nr))==='announced')return ''; return `<div class="rating-buttons ${compact?'compact':''}">${['minus','neutral','plus','super'].map((rating)=>`<button class="rating-${rating} ${current===rating?'active':''}" data-action="rate" data-nr="${nr}" data-rating="${rating}" data-visible-rating="${current||''}" ${actionEpoch()} aria-pressed="${current===rating}" aria-label="${RATING_LABELS[rating]}">${symbols[rating]}${compact?'':`<small>${RATING_LABELS[rating]}</small>`}</button>`).join('')}</div>`; }
function miniRow(episode,queueControls=false) {
  if(episode.releasePreview)return announcementCard(episode);
  const status=statusOf(episode.nr); return `<article class="mini-row ${queueControls?'fk-queue-row':''}"><button class="mini-main" data-open-episode="${episode.nr}"><span class="episode-number">${episode.nr>=10000?'✦':episode.nr}</span><span><strong>${esc(episode.titel)}</strong><small>${queueControls?esc([episode.durationMin?formatDuration(episode.durationMin):null,episode.year].filter(Boolean).join(' · ')||episodeCategoryLabel(episode)):metaLine(episode)}</small></span></button>${queueControls?`<div class="row-actions"><button data-action="queue-up" data-nr="${episode.nr}" aria-label="Nach oben verschieben">↑</button><button data-action="queue-down" data-nr="${episode.nr}" aria-label="Nach unten verschieben">↓</button><button data-action="queue-remove" data-nr="${episode.nr}" aria-label="Aus Warteschlange entfernen">×</button></div>`:`<div class="status-dots">${status.rating?`<span class="rating-dot ${status.rating}">${symbols[status.rating]}</span>`:status.heard?'<span class="heard-dot">✓</span>':''}</div>`}</article>`;
}
function compactCard(episode) {
  const status=statusOf(episode.nr),pinned=appState.user.pinned.includes(episode.nr);
  return `<article class="episode-card compact-card"><button class="episode-card-main" data-open-episode="${episode.nr}"><span class="episode-number">${episode.nr>=10000?'✦':episode.nr}</span><span class="episode-card-copy"><strong>${esc(episode.titel)}</strong><small>${metaLine(episode)}</small></span></button><div class="compact-actions">${status.rating?`<span class="rating-pill ${status.rating}">${symbols[status.rating]}</span>`:status.heard?'<span class="heard-pill">✓</span>':''}<button data-action="pin" data-nr="${episode.nr}" data-member="${pinned}" ${actionEpoch()} class="icon-button pin-action ${pinned?'active':''}" aria-label="${pinned?'Anheftung lösen':'Folge anheften'}" title="${pinned?'Anheftung lösen':'Folge anheften'}">${pinIcon(pinned)}</button></div></article>`;
}
function detailedCard(episode) {
  const status=statusOf(episode.nr),pinned=appState.user.pinned.includes(episode.nr),queued=appState.user.settings.queue.includes(episode.nr);
  return `<article class="episode-card detailed-card"><button class="episode-card-header" data-open-episode="${episode.nr}"><span class="episode-number">${episode.nr>=10000?'✦':episode.nr}</span><span><strong>${esc(episode.titel)}</strong><small>${metaLine(episode)}</small></span><span class="chevron">›</span></button>${displayEpisodeDescription(episode)?`<p>${esc(displayEpisodeDescription(episode).slice(0,230))}${displayEpisodeDescription(episode).length>230?' …':''}</p>`:''}<div class="episode-tags">${tagChipsHtml(episode,4)}</div>${ratingButtons(episode.nr,status.rating,true)}<div class="episode-card-footer"><button ${episodeAvailability(episode)==='announced'?'disabled aria-label="Noch nicht veröffentlicht"':''} data-action="heard" data-nr="${episode.nr}" ${hearingViewAttribute(episode.nr)} class="text-icon-button ${status.heard?'active':''}">${status.heard?'✓ Gehört':'Als gehört markieren'}</button><button data-action="queue" data-nr="${episode.nr}" data-member="${queued}" ${actionEpoch()} class="text-icon-button ${queued?'active':''}">${queued?'✓ Als Nächstes':'＋ Als Nächstes'}</button><button data-action="pin" data-nr="${episode.nr}" data-member="${pinned}" ${actionEpoch()} class="text-icon-button pin-action ${pinned?'active':''}">${pinIcon(pinned)}<span>${pinned?'Angeheftet':'Anheften'}</span></button></div></article>`;
}
function coverImageMarkup(episode,loading='lazy') {
  const url=coverCandidates(episode)[0];
  return url?`<img src="${esc(url)}" alt="${episode.releasePreview?'Cover der angekündigten Folge':'Cover zu '+esc(episode.titel)}" loading="${loading}" decoding="async" referrerpolicy="no-referrer" data-cover-image data-cover-nr="${episode.nr}"${episodeGroup(episode)==='archive'?' class="fk-archival-cover"':''}>`:'';
}
function markReleaseCoverReady(image){const row=image.closest('[data-upcoming-release]');if(row&&image.naturalWidth)row.classList.add('fk-release-ready');}
function updateDetailGlow(image){
  const hero=image.closest('.detail-cover-hero');if(!hero||!image.naturalWidth)return;
  const url=image.currentSrc||image.src;
  try{const parsed=new URL(url,location.href);if(!['http:','https:'].includes(parsed.protocol))return;hero.style.setProperty('--fk-art-glow','url('+JSON.stringify(parsed.href)+')');}catch{}
}
function markArchiveCoverLoaded(image) {
  if(!image.matches?.('img.fk-archival-cover')||!image.naturalWidth||!image.naturalHeight)return;
  image.classList.add('is-loaded');
  image.style.setProperty('--fk-cover-preview-width',Math.round(image.naturalWidth*2)+'px');
  image.style.setProperty('--fk-cover-preview-height',Math.round(image.naturalHeight*2)+'px');
}
async function recoverCover(image) {
  image.classList.remove('is-loaded','fk-cover-ready');
  const episode=getEpisode(Number(image.dataset.coverNr));
  if(!episode||!image.isConnected){image.classList.add('hidden');return;}
  const tried=new Set(JSON.parse(image.dataset.coverTried||'[]'));
  tried.add(image.getAttribute('src'));
  image.dataset.coverTried=JSON.stringify([...tried]);
  const next=coverCandidates(episode).find(url=>!tried.has(url));
  if(next){image.src=next;return;}
  if(!image.dataset.coverLookup){
    image.dataset.coverLookup='1';
    const fallback=await lookupEpisodeArtwork(episode);
    if(!image.isConnected)return;
    if(fallback&&!tried.has(fallback)){image.src=fallback;return;}
  }
  image.classList.add('hidden');
  const upcoming=image.closest('[data-upcoming-release]');if(upcoming){upcoming.remove();if(!$('homeReleases').children.length)$('homeReleaseCard').classList.add('hidden');}
  image.closest('.detail-cover-hero')?.style.removeProperty('--fk-art-glow');
}
function coverCard(episode) {
  const status=statusOf(episode.nr),statusHtml=status.rating?`<span class="rating-pill ${status.rating}">${symbols[status.rating]}</span>`:status.heard?'<span class="heard-pill">✓</span>':'';
  const cover=coverImageMarkup(episode);
  return `<article class="cover-card"><button class="cover-card-main" data-open-episode="${episode.nr}"><span class="cover-art${episodeGroup(episode)==='archive'?' fk-archival-frame':''}${episode.nr===11310?' fk-event-poster-square':''}"><span class="cover-placeholder ${episodeGroup(episode)==='archive'?'fk-archive-cover':''}"><b>${episodeGroup(episode)==='archive'?esc(episode.titel):episode.nr>=10000?'✦':episode.nr}</b><small>${episodeGroup(episode)==='archive'?esc(episodeCategoryLabel(episode)+' · '+(episode.year||'Archiv')):'Die drei ???'}</small></span>${cover}<span class="cover-status">${statusHtml}</span></span><span class="cover-card-copy"><small>${episodeTypeLabel(episode)}</small><strong>${esc(episode.titel)}</strong><span>${esc(episode.author||null)}</span></span></button></article>`;
}
function episodeDeepLink(nr) {
  const url=new URL(location.href);
  url.hash=`episode-${Number(nr)}`;
  return url.toString();
}
function episodeFromHash(hash=location.hash) {
  const match=String(hash||'').match(/^#episode-(\d+)$/i);
  return match?getEpisode(Number(match[1])):null;
}
async function shareEpisodeLink(nr) {
  const episode=getEpisode(nr); if(!episode) return;
  const url=episodeDeepLink(episode.nr);
  try {
    if(navigator.share) await navigator.share({title:`${episode.nr>=10000?'Spezial':`Folge ${episode.nr}`} · ${episode.titel}`,text:`${episode.titel} · Die Fallkartei`,url});
    else {await navigator.clipboard.writeText(url);toast('Folgenlink kopiert.');}
  } catch(error) {
    if(error?.name!=='AbortError') {
      try {await navigator.clipboard.writeText(url);toast('Folgenlink kopiert.');}
      catch {toast('Folgenlink konnte nicht geteilt werden.','error');}
    }
  }
}
function relationSearchScore(episode,query) {
  const q=normalizeText(query); if(!q||/^(?:folge\s+)?\d+$/.test(q)) return 0;
  let score=0;
  for(const relation of storyRelationsForEpisode(episode.nr)) {
    const hay=normalizeText(`${relation.title} ${relation.type} ${relation.description||''}`);
    if(hay.includes(q)) score=Math.max(score,116);
    const tokens=q.split(' ').filter(Boolean);
    if(tokens.length&&tokens.every((token)=>token.length<3?hay.split(' ').includes(token):hay.includes(token))) score=Math.max(score,96);
  }
  return score;
}
function relationSectionHtml(episode) {
  const relations=storyRelationsForEpisode(episode.nr).slice(0,3);
  if(!relations.length) return '';
  return `<section class="detail-section detail-section-secondary story-relations-section"><div class="detail-section-heading"><div><h3>Zusammenhänge</h3><p>Echte Figuren-, Handlungs- oder Rückbezüge – unabhängig von allgemeinen Ähnlichkeiten.</p></div></div><div class="story-relation-list">${relations.map((relation)=>{
    const related=relation.relatedEpisodes.slice(0,6);
    return `<article class="story-relation-card"><span>${esc(relation.type)}</span><strong>${esc(relation.title)}</strong><p>${esc(relation.description||'Diese Folgen sind redaktionell als zusammengehörig hinterlegt.')}</p><div class="story-relation-episodes">${related.map((item)=>`<button data-open-episode="${item.nr}" aria-label="${esc(item.titel)} öffnen"><b>${item.nr>=10000?'✦':item.nr}</b><span>${esc(item.titel)}</span></button>`).join('')}</div></article>`;
  }).join('')}</div></section>`;
}
function detailCoverMarkup(episode) {
  const placeholder=`<span class="detail-cover-placeholder ${episodeGroup(episode)==='archive'?'fk-archive-cover':''}"><b>${episodeGroup(episode)==='archive'?esc(episode.titel):episode.nr>=10000?'✦':episode.nr}</b><small>${episodeGroup(episode)==='archive'?esc(episodeCategoryLabel(episode)+' · '+(episode.year||'Historische Ausgabe')):'Die drei ???'}</small></span>`;
  const image=coverImageMarkup(episode,'eager');
  const artwork=`<span aria-hidden="true" class="detail-cover-art${episodeGroup(episode)==='archive'?' fk-archival-frame':''}">${placeholder}${image}${episode.coverUrl?`<span class="detail-cover-zoom" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="10.5" cy="10.5" r="5.5"></circle><path d="m15 15 4.5 4.5"></path></svg></span>`:''}</span>`;
  const artworkControl=episode.coverUrl
    ?`<div class="detail-cover-button detail-cover-interactive">${artwork}<button class="detail-cover-control" data-cover-preview="${episode.nr}">Cover vergrößern</button></div>`
    :`<div class="detail-cover-button is-placeholder">${artwork}</div>`;

  const info=[
    episode.author,
    episode.durationMin?formatDuration(episode.durationMin):null,
  ].filter(Boolean).map(esc).join(' · ');

  return `<section class="detail-cover-hero">
    ${artworkControl}
    <div class="detail-cover-copy">
      <span>${esc(episodeTypeLabel(episode))}</span>
      <strong>${esc(episode.titel)}</strong>
      ${info?`<p>${info}</p>`:''}
      ${episode.releaseDate?`<small>${availableEpisode(episode)?'Veröffentlicht':'Erscheint am'} ${formatDate(episode.releaseDate)}</small>`:''}
    </div>
  </section>`;
}
function renderCoverPreview(nr) {
  const episode=getEpisode(Number(nr));
  if(!episode?.coverUrl) {
    toast('Für diese Folge ist noch kein Cover verfügbar.','warning');
    return;
  }
  $('coverPreviewTitle').textContent=episode.titel;
  $('coverPreviewContent').innerHTML=`<figure class="cover-preview-figure">
    <span class="cover-preview-art${episodeGroup(episode)==='archive'?' fk-archival-frame':''}">
      <span class="cover-preview-placeholder"><b>${episode.nr>=10000?'✦':episode.nr}</b><small>Die drei ???</small></span>
      ${coverImageMarkup(episode,'eager')}
    </span>
    <figcaption><span>${episodeTypeLabel(episode)}</span><strong>${esc(episode.titel)}</strong></figcaption>
  </figure>`;
  openDialog('coverPreviewDialog');
}

function actualArchiveProgress() {
  const available=appState.catalog.filter(completionEligibleEpisode);
  const heard=available.filter((episode)=>statusOf(episode.nr).heard).length;
  return {heard,total:available.length,percent:completionPercent(heard,available.length)};
}
function archiveUnlocked() {
  return Boolean(appState.user.settings.archiveUnlockedAt)||Boolean(appState.debugArchivePreview);
}
function archiveDisplayProgress() {
  const actual=actualArchiveProgress();
  if(appState.debugArchivePreview&&actual.total) return {...actual,heard:actual.total,percent:100,debug:true};
  return {...actual,debug:false};
}
function archiveDate() {
  return appState.debugArchivePreview?nowIso():appState.user.settings.archiveUnlockedAt;
}
function confettiHtml(count=44) {
  const colors=['#f6d06f','#fff0b2','#c99932','#e9b949','#ffffff','#8e6b24'];
  return Array.from({length:count},(_,index)=>{
    const left=Math.round(Math.random()*100);
    const delay=(Math.random()*.8).toFixed(2);
    const duration=(2.2+Math.random()*1.8).toFixed(2);
    const drift=Math.round(-90+Math.random()*180);
    const rotate=Math.round(Math.random()*540);
    return `<i style="--x:${left}%;--delay:${delay}s;--duration:${duration}s;--drift:${drift}px;--rotate:${rotate}deg;--confetti:${colors[index%colors.length]}"></i>`;
  }).join('');
}
function archiveCodeSearchMatch(query=appState.search) {
  const code=getArchiveCode();
  return Boolean(code)&&String(query||'').trim().toUpperCase()===code;
}
function fourthQuestionMarkName() {
  return cleanProfileName(appState.user.settings.profileName)||'Detektiv';
}
function fourthQuestionMarkSearchCard() {
  const name=fourthQuestionMarkName();
  return `<article class="episode-card fourth-question-search-result"><button data-action="open-fourth-question-mark"><span class="fourth-question-search-symbol" aria-hidden="true"><i>?</i><i>?</i><i>?</i><i>?</i></span><span class="fourth-question-search-copy"><small>Verborgene Sonderfolge</small><strong>Herzlichen Glückwunsch, ${esc(name)}</strong><em>Eine letzte Spur wurde gefunden.</em></span><b>›</b></button></article>`;
}
function archiveStats() {
  const progress=archiveDisplayProgress();
  const totalMinutes=appState.user.history.reduce((sum,item)=>sum+(getEpisode(item.nr)?.durationMin||0),0);
  const listenCounts=new Map();
  for(const item of appState.user.history) listenCounts.set(item.nr,(listenCounts.get(item.nr)||0)+1);
  const mostListened=[...listenCounts.entries()].sort((a,b)=>b[1]-a[1])[0];
  const mostEpisode=mostListened?getEpisode(mostListened[0]):null;
  const ratings=Object.values(appState.user.episodes).filter((status)=>status.rating);
  const ratingCounts={minus:0,neutral:0,plus:0,super:0};
  ratings.forEach((status)=>{ratingCounts[status.rating]=(ratingCounts[status.rating]||0)+1;});
  const commonRating=Object.entries(ratingCounts).sort((a,b)=>b[1]-a[1])[0];
  const historyDates=appState.user.history
    .map((item)=>new Date(item.at))
    .filter((date)=>!Number.isNaN(date.getTime()))
    .sort((a,b)=>a-b);
  const firstListenAt=historyDates[0]?.toISOString()||null;
  const heardEpisodes=appState.catalog.filter((episode)=>statusOf(episode.nr).heard);
  const oldestRevisit=heardEpisodes
    .map((episode)=>({episode,at:statusOf(episode.nr).heardAt}))
    .filter((entry)=>entry.at&&!Number.isNaN(new Date(entry.at).getTime()))
    .sort((a,b)=>new Date(a.at)-new Date(b.at))[0]||null;
  const unlockedAt=archiveDate();
  const completionDays=firstListenAt&&unlockedAt
    ?Math.max(0,Math.round((new Date(unlockedAt)-new Date(firstListenAt))/86400000))
    :0;
  const profile=buildTasteProfile();
  const insights=topProfileInsights(profile);
  return {
    ...progress,
    hours:Math.round(totalMinutes/60),
    ratings:ratings.length,
    ratedPercent:progress.total?Math.round(appState.catalog.filter(e=>completionEligibleEpisode(e)&&statusOf(e.nr).rating).length/progress.total*100):0,
    reheard:[...listenCounts.values()].filter((count)=>count>1).length,
    mostEpisode,
    mostCount:mostListened?.[1]||0,
    commonRating:commonRating?.[1]?RATING_LABELS[commonRating[0]]:'Noch offen',
    firstListenAt,
    oldestRevisit,
    completionDays,
    favoriteTheme:insights.tags[0]?.label||'Noch nicht ermittelt',
    unlockedAt,
  };
}
function showArchiveCelebration({debug=false}={}) {
  const content=$('archiveCelebrationContent');
  content.innerHTML=`<div class="archive-confetti" aria-hidden="true">${confettiHtml()}</div><section class="archive-celebration-card"><div class="archive-file-animation" aria-hidden="true"><div class="archive-file-tab">DIE FALLKARTEI</div><div class="archive-file-sheet"><span>LETZTE AKTE</span><strong>✓</strong></div><div class="archive-seal">100 %</div></div><span class="eyebrow">${debug?'Debug-Vorschau':'Meilenstein erreicht'}</span><h2>Fallkartei vollständig</h2><p>Du hast jede aktuell verfügbare Folge gehört. Das vollständige Archiv gehört jetzt dir.</p><div class="archive-celebration-reward"><strong>${debug?'Testansicht des Archivabzeichens':'Vollständiges Archiv'}</strong><span>${debug?'Nur temporäre Vorschau – nichts wird freigeschaltet oder gespeichert.':'Abzeichen und Archivgold-Banner für dein teilbares Profil dauerhaft freigeschaltet'}</span></div><div class="archive-celebration-actions"><button class="button primary full" data-action="archive-relisten">Lange nicht gehörte Folge finden</button><button class="button secondary full" data-action="archive-open-profile">Archivprofil ansehen</button><button class="text-button muted-button" data-close-dialog="archiveCelebrationDialog">Schließen</button></div></section>`;
  openDialog('archiveCelebrationDialog');
  try {navigator.vibrate?.([24,45,24]);} catch {}
}
function renderArchiveDossier() {
  const unlock=unlockArchiveDossier();
  const data=archiveStats();
  const firstDiscovery=unlock.first;
  const code=unlock.code||getArchiveCode();
  const firstListen=data.firstListenAt?formatDate(data.firstListenAt):'Nicht dokumentiert';
  const oldestTrace=data.oldestRevisit
    ?`${data.oldestRevisit.episode.nr}. ${data.oldestRevisit.episode.titel}`
    :'Noch keine Spur';
  $('archiveDossierContent').innerHTML=`<section class="archive-dossier ${data.debug?'is-debug':''} ${firstDiscovery?'first-discovery':''}">
    <div class="archive-dossier-stamp">${data.debug?'TEST':'STRENG VERTRAULICH'}</div>
    ${firstDiscovery?`<div class="archive-secret-unlock"><span class="archive-secret-key">✦</span><div><small>ZUSATZFREIGABE ERTEILT</small><strong>Archivgold-Hintergrund</strong><p>Du hast Akte 100 gefunden. Der goldene Hintergrund für teilbare Profilbilder wurde freigeschaltet und kann ab jetzt jederzeit ein- oder ausgeschaltet werden.</p></div></div>`:''}
    <div class="archive-dossier-heading"><span>AKTE 100 · VERSCHLUSSSTUFE GOLD</span><strong>Hüter des vollständigen Archivs</strong><small>${data.debug?'Temporäre Debug-Vorschau':`Erstmals vollständig am ${formatDate(data.unlockedAt)}`}</small></div>
    <button class="archive-clearance-card" data-action="copy-archive-code" data-code="${esc(code)}"><span>PERSONALISIERTER ARCHIVCODE</span><strong>${esc(code)}</strong><small>Lokaler Schlüssel. Für spätere Ermittlungen aufbewahren.</small></button>
    <div class="archive-dossier-grid archive-dossier-grid-six">
      <div><span>Status</span><strong>${data.heard===data.total&&data.total>0?'Vollständig':`${data.heard}/${data.total}`}</strong></div>
      <div><span>Hörzeit</span><strong>${data.hours} Std.</strong></div>
      <div><span>Bewertet</span><strong>${data.ratedPercent} %</strong></div>
      <div><span>Mehrfach gehört</span><strong>${data.reheard}</strong></div>
      <div><span>Erste Spur</span><strong>${esc(firstListen)}</strong></div>
      <div><span>Archivweg</span><strong>${data.completionDays} Tage</strong></div>
    </div>
    <div class="archive-dossier-feature"><span>Meistgehörter Fall</span><strong>${data.mostEpisode?`${data.mostEpisode.nr}. ${esc(data.mostEpisode.titel)}`:'Noch keiner'}</strong><small>${data.mostCount?`${data.mostCount} dokumentierte Hörvorgänge`:'Noch kein Verlauf vorhanden'}</small></div>
    <div class="archive-dossier-feature"><span>Älteste Wiederhörspur</span><strong>${esc(oldestTrace)}</strong><small>${data.oldestRevisit?`Zuletzt gehört: ${formatDate(data.oldestRevisit.at)}`:'Noch nicht ermittelt'}</small></div>
    <div class="archive-dossier-feature"><span>Archivsignatur</span><strong>${esc(data.favoriteTheme)} · ${esc(data.commonRating)}</strong><small>Bevorzugtes Motiv und häufigste Bewertung deiner Fallkartei.</small></div>
    <div class="archive-secret-protocol"><span>GEHEIMES PROTOKOLL</span><p>Die vollständige Fallkartei ist kein Endpunkt. Neue Akten dürfen hinzukommen – der Rang bleibt bestehen.</p><div><i></i><i></i><i></i></div></div>
  </section>`;
  if(firstDiscovery&&$('profileDialog')?.open) renderProfile();
  openDialog('archiveDossierDialog');
}
function renderFourthQuestionMarkCase() {
  const unlock=unlockFourthQuestionMark();
  if(!unlock.unlocked) return;
  const name=fourthQuestionMarkName();
  const debug=appState.debugArchivePreview;
  $('fourthQuestionMarkDialogTitle').textContent=`Herzlichen Glückwunsch, ${name}`;
  $('fourthQuestionMarkContent').innerHTML=`<section class="fourth-question-case ${debug?'is-debug':''} ${unlock.first?'first-unlock':''}">
    <div class="fourth-question-sequence" aria-hidden="true"><span>?</span><span>?</span><span>?</span><span>?</span></div>
    <span class="eyebrow">${debug?'Temporäre Vorschau':'Letzte Spur entschlüsselt'}</span>
    <h3>Herzlichen Glückwunsch, ${esc(name)}</h3>
    <p>Du hast alle verborgenen Rätsel der Fallkartei gefunden. Du hast nicht nur jede verfügbare Folge gehört, sondern auch bewiesen, dass du selbst ein außergewöhnlicher Detektiv bist.</p>
    <div class="fourth-question-unlock"><span class="fourth-question-unlock-mark">????</span><div><small>${debug?'NICHT GESPEICHERT':'DAUERHAFT FREIGESCHALTET'}</small><strong>Das vierte Fragezeichen</strong><em>Alle verborgenen Spuren gefunden</em></div></div>
    <div class="fourth-question-message"><span>ABSCHLUSSMELDUNG</span><p>Fall gelöst. Archiv vollständig. Ermittlerstatus bestätigt.</p></div>
    <button class="button primary full" data-close-dialog="fourthQuestionMarkDialog">Zur Fallkartei zurückkehren</button>
  </section>`;
  if(unlock.first) {
    renderProfileProgress();
    try {navigator.vibrate?.([18,35,18,35,42]);} catch {}
  }
  openDialog('fourthQuestionMarkDialog');
}
function scheduleArchiveAchievementCheck() {
  if(!achievementChecksEnabled||archiveCheckQueued||appState.debugArchivePreview) return;
  archiveCheckQueued=true;
  queueMicrotask(async()=>{
    archiveCheckQueued=false;
    const progress=actualArchiveProgress();
    if(!progress.total) return;
    const settings=appState.user.settings;
    if(progress.heard>=progress.total&&!settings.archiveUnlockedAt) {
      settings.archiveUnlockedAt=nowIso();
      settings.archiveUnlockTotal=progress.total;
      settings.archiveCelebrationSeen=false;
      await saveUser(true);
    }
    if(settings.archiveUnlockedAt&&!settings.archiveCelebrationSeen) {
      settings.archiveCelebrationSeen=true;
      await saveUser(true);
      renderHome();
      setTimeout(()=>showArchiveCelebration(),180);
    }
  });
}
function archiveBadgeHtml(data) {
  if(!data.archiveUnlocked) return '';
  const current=data.heard===data.total&&data.total>0
    ?`${data.total} von ${data.total} Folgen · aktuell vollständig`
    :`Einmal vollständig abgeschlossen · aktuell ${data.heard} von ${data.total}`;
  return `<button class="archive-profile-badge ${data.debugArchive?'is-debug':''}" data-action="archive-badge"><span class="archive-badge-mark">✓</span><span>${data.debugArchive?'<small>DEBUG-VORSCHAU</small>':''}<strong>Vollständiges Archiv</strong><em>${esc(current)}</em></span><b>Archivgold</b></button>`;
}
function archiveShareStyleHtml(data) {
  if(!data.archiveUnlocked||!data.archiveGoldBackgroundUnlocked) return '';
  return `<section class="archive-share-style"><div><span>Hintergrund fürs Teilen</span><small>Der Archivgold-Banner bleibt in beiden Varianten sichtbar.</small></div><div class="archive-share-style-options" role="group" aria-label="Hintergrund für das teilbare Profil"><button class="${data.archiveShareStyle==='normal'?'active':''}" data-action="archive-share-style" data-style="normal">Normal</button><button class="${data.archiveShareStyle==='gold'?'active':''}" data-action="archive-share-style" data-style="gold">Archivgold</button></div></section>`;
}
function fourthQuestionMarkBannerHtml(data) {
  if(!data.fourthQuestionMarkUnlocked) return '';
  return `<button class="fourth-question-profile-banner ${data.debugArchive?'is-debug':''}" data-action="fourth-question-mark-banner"><span class="fourth-question-banner-symbol" aria-hidden="true">????</span><span>${data.debugArchive?'<small>DEBUG-VORSCHAU</small>':''}<strong>Das vierte Fragezeichen</strong><em>Alle verborgenen Spuren gefunden</em></span><b>›</b></button>`;
}
function renderProfileProgress() {
  const progress=archiveDisplayProgress();
  $('profileProgress').textContent=`${progress.percent} %`; $('profileButton').setAttribute('aria-label',`${progress.percent} % Profil öffnen`);
  $('profileButton').classList.toggle('archive-unlocked',archiveUnlocked());
  $('profileButton').classList.toggle('archive-complete',progress.percent===100);
}
function recommendationStatusLabel() {
  return appState.recommendationStatus==='heard'
    ?'gehörte'
    :appState.recommendationStatus==='all'
      ?'gehörte oder ungehörte'
      :'ungehörte';
}
function setRecommendationNotice(message='',type='info') {
  const node=$('recommendationNotice');
  node.textContent=message;
  node.dataset.type=type;
  node.classList.toggle('hidden',!message);
}
function updateRecommendationIntro() {
  const intro=$('recommendationIntro');
  if(!intro) return;
  const progress=actualArchiveProgress();
  if(appState.recommendationStatus==='heard') {
    intro.textContent='Ein bekannter Fall, passend zu deinem Geschmack und möglichst lange nicht gehört.';
  } else if(appState.recommendationStatus==='all') {
    intro.textContent='Neue und bekannte Fälle dürfen gemeinsam vorgeschlagen werden.';
  } else if(progress.total&&progress.heard>=progress.total&&!appState.catalog.some(e=>recommendableEpisode(e)&&!statusOf(e.nr).heard&&matchesDiscovery(e,'central','unheard',knownStoryKeys()))) {
    intro.textContent='Dein Archiv ist vollständig. Wähle „Nur gehörte“, um einen Fall wiederzuentdecken.';
  } else {
    intro.textContent='Persönlich, verfügbar und noch ungehört.';
  }
}
let lastRandomCase=null,randomDrawPending=false,randomDrawToken=0;
function drawRandomCase(){
  if(randomDrawPending)return;
  const candidates=appState.catalog.filter(recommendableEpisode);
  const alternatives=candidates.filter(e=>e.nr!==lastRandomCase);
  const pool=alternatives.length?alternatives:candidates;
  if(!pool.length){toast('Keine verfügbare Hörspielfolge gefunden.','warning');return;}
  const episode=pool[Math.floor(Math.random()*pool.length)];
  const reduce=appState.user.settings.reducedMotion||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  lastRandomCase=episode.nr;
  if(reduce){renderEpisodeDetail(episode.nr);return;}
  randomDrawPending=true;const token=++randomDrawToken;
  $('drawRandomCase').disabled=true;openDialog('randomCaseDialog');
  setTimeout(()=>{
    if(token!==randomDrawToken)return;
    const show=$('randomCaseDialog').open;
    randomDrawPending=false;$('drawRandomCase').disabled=false;
    if(!show)return;
    closeDialog('randomCaseDialog');renderEpisodeDetail(episode.nr);
  },520);
}
function pickRecommendation() {
  const previousNr=appState.recommendationNr;
  const result=chooseRecommendation({
    collection:appState.recommendationGroup,...appState.tagFilters.recommendation,
    time:appState.time,
    mood:appState.mood,
    status:appState.recommendationStatus,
    author:appState.recommendationAuthor,
    era:appState.recommendationEra,
    currentNr:previousNr,
    recentNrs:appState.recommendationSessionHistory,
    timeMatcher:timeMatches,
    moodMatcher:moodMatches,
  });

  if(result.state==='empty') {
    const label=recommendationStatusLabel();
    const message=appState.recommendationStatus==='unheard'
      ?'Keine ungehörte Folge mit diesen Filtern gefunden. Wähle bei Hörstatus „Nur gehörte“ oder passe die Filter an.'
      :`Keine ${label} Folge mit diesen Filtern gefunden. Passe die Auswahl an.`;
    setRecommendationNotice(message,'warning');
    appState.recommendationNr=null;
    renderRecommendation();
    toast(message,'warning');
    return;
  }

  if(result.state==='no-alternative') {
    const label=recommendationStatusLabel();
    const message=`Keine weitere ${label} Folge mit diesen Filtern gefunden. Passe die Filter bei Bedarf an.`;
    setRecommendationNotice(message,'warning');
    renderRecommendation();
    toast(message,'warning');
    return;
  }

  if($('toast')?.dataset.type==='warning')hideToast();
  appState.recommendationNr=result.episode.nr;
  appState.recommendationSessionHistory=[
    ...appState.recommendationSessionHistory.filter((nr)=>nr!==result.episode.nr),
    result.episode.nr,
  ].slice(-3);
  setRecommendationNotice('');
  renderRecommendation();
  const card=$('recommendationCard');card.classList.remove('fk-recommendation-enter');void card.offsetWidth;card.classList.add('fk-recommendation-enter');
}
function renderRecommendation() {
  updateRecommendationIntro();
  const episode=getEpisode(appState.recommendationNr);
  $('recommendationResult').classList.toggle('hidden',!episode);
  if(!episode) return;
  const profile=buildTasteProfile(),score=recommendationScore(episode,profile),match=matchPresentation(episode,profile,score),stream=preferredStreaming(episode),status=statusOf(episode.nr);
  const modeChip=status.heard
    ?`<span>Zuletzt gehört: ${esc(formatRelativeDate(status.heardAt))}</span>`
    :'<span>Noch ungehört</span>';
  $('recommendationCard').innerHTML=`<div class="recommendation-topline"><span class="match-level">${esc(match.level)}</span>${match.ratingCount<5?'':`<span>Passungsindex ${match.scoreValue}/100</span>`}</div>${match.ratingCount>=5?`<div class="fk-match-meter" role="meter" aria-label="Persönlicher Passungsindex, keine Wahrscheinlichkeit" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${match.scoreValue}"><span style="width:${match.scoreValue}%"></span></div>`:'' }<button class="recommendation-title fk-recommendation-title" data-open-episode="${episode.nr}"><span class="fk-recommendation-art">${coverImageMarkup(episode)}<span aria-hidden="true">▤</span></span><span class="fk-recommendation-copy"><small>${episodeTypeLabel(episode)}</small><strong>${esc(episode.titel)}</strong></span></button>${displayEpisodeDescription(episode)?`<p class="recommendation-description">${esc(displayEpisodeDescription(episode).slice(0,260))}${displayEpisodeDescription(episode).length>260?' …':''}</p>`:''}<div class="reason-chips">${modeChip}${match.reasons.map((reason)=>`<span>${esc(reason)}</span>`).join('')}</div>${stream?`<a class="button primary full" href="${esc(stream.url)}" target="_blank" rel="noopener">▶ In ${esc(stream.label)} anhören</a>`:`<button class="button primary full" data-open-episode="${episode.nr}">Details öffnen</button>`}<div class="recommendation-secondary"><button data-open-episode="${episode.nr}" class="text-button">Details</button><button data-action="queue" data-nr="${episode.nr}" data-member="${appState.user.settings.queue.includes(episode.nr)}" ${actionEpoch()} class="text-button">${appState.user.settings.queue.includes(episode.nr)?'Aus Warteschlange':'Als Nächstes'}</button><button data-action="snooze" data-nr="${episode.nr}" class="text-button">Heute nicht</button><button data-action="hide-recommendation" data-nr="${episode.nr}" class="text-button">Ausblenden</button></div>`;
}
function backupDue() {
  const current=activityCount(),last=Number(appState.user.settings.lastBackupActivityCount)||0,newActivity=current-last,lastDate=appState.user.settings.lastBackupAt?new Date(appState.user.settings.lastBackupAt):null;
  const days=lastDate?Math.floor((Date.now()-lastDate.getTime())/86400000):Infinity; const dismissed=appState.user.settings.backupReminderDismissedAt&&Date.now()-new Date(appState.user.settings.backupReminderDismissedAt).getTime()<7*86400000;
  return !dismissed && current>10 && (newActivity>=25||days>=30);
}
function renderHomeReleases(){
  const {latest}=releaseHighlights(appState.catalog,e=>coverCandidates(e).length>0);
  const upcoming=appState.catalog.filter(e=>e.releasePreview&&coverCandidates(e).length).sort((a,b)=>a.releaseDate.localeCompare(b.releaseDate)||a.nr-b.nr)[0];
  const rows=[[latest,'Zuletzt erschienen'],[upcoming,'Als Nächstes angekündigt']].filter(([e])=>e);
  $('homeReleaseCard').classList.toggle('hidden',!rows.length);
  $('homeReleases').innerHTML=rows.map(([e,label])=>e.releasePreview?announcementCard(e):`<button class="fk-release-row" ${e===upcoming?'data-upcoming-release':''} data-open-episode="${e.nr}"><span class="fk-release-art">${coverImageMarkup(e,e===upcoming?'eager':'lazy')}<b>${e.nr}</b></span><span class="fk-release-copy"><small>${esc(label)}</small><strong>${esc(e.titel)}</strong><small>Folge ${e.nr} · ${esc(formatDate(e.releaseDate))}</small></span><span aria-hidden="true">›</span></button>`).join('');
}
function renderHome() {
  renderProfileProgress(); renderRecommendation(); renderHomeReleases();
  const queue=appState.user.settings.queue.map(getEpisode).filter(Boolean); $('homeQueue').innerHTML=queue.length?queue.slice(0,4).map((episode)=>miniRow(episode)).join(''):'<p class="muted">Noch keine Folge vorgemerkt.</p>';
  const pinned=appState.user.pinned.map(getEpisode).filter(Boolean); $('homePinned').innerHTML=pinned.length?pinned.slice(0,5).map((episode)=>miniRow(episode)).join(''):'<p class="muted">Noch nichts angeheftet.</p>';
  const seen=new Set(),history=[]; for (const item of appState.user.history) if (!seen.has(item.nr)&&getEpisode(item.nr)) { seen.add(item.nr); history.push(getEpisode(item.nr)); }
  $('homeHistory').innerHTML=history.length?history.slice(0,5).map((episode)=>miniRow(episode)).join(''):(status.heard?'<p class="muted">Keine datierten Hörtermine gespeichert.</p>':'<p class="muted">Noch kein Hörvorgang erfasst.</p>');
  const due=backupDue(); $('backupReminder').classList.toggle('hidden',!due); if (due) $('backupReminderText').textContent=`Seit dem letzten Backup sind ${Math.max(0,activityCount()-(appState.user.settings.lastBackupActivityCount||0))} neue Aktivitäten gespeichert.`;
  scheduleArchiveAchievementCheck();
}

function filteredEpisodes() {
  const profile=buildTasteProfile(); let rows=appState.catalog.map((episode)=>({episode,search:Math.max(searchScore(episode,appState.search),relationSearchScore(episode,appState.search))})).filter((row)=>!appState.search||row.search>0);
  rows=rows.filter(({episode})=>matchesEpisodeCollection(episode,{group:appState.groupFilter,collection:appState.collectionFilter,availability:appState.availabilityFilter})&&matchesEpisodeTags(episode,appState.tagFilters.episodes.tags,appState.tagFilters.episodes.mode,appState.tagFilters.episodes.includeSecondary)).filter(({episode})=>{ const status=statusOf(episode.nr); if (appState.filter==='unheard') return !status.heard; if (appState.filter==='heard') return status.heard; if (appState.filter==='rated') return Boolean(status.rating); if (RATING_ORDER.includes(appState.filter)) return status.rating===appState.filter; if (appState.filter==='notes') return Boolean(status.note?.trim()); if (appState.filter==='reheard') return (status.listenCount||0)>1; return true; }).filter(({episode})=>matchesAuthor(episode,appState.authorFilter)).filter(({episode})=>appState.eraFilter==='all'||episode.era===appState.eraFilter).filter(({episode})=>appState.yearFilter==='all'||String(episode.year)===appState.yearFilter);
  const nextPreview=rows.filter(({episode})=>episode.releasePreview).sort((a,b)=>a.episode.releaseDate.localeCompare(b.episode.releaseDate)||a.episode.nr-b.episode.nr)[0];
  rows=rows.filter(row=>!row.episode.releasePreview||(row===nextPreview&&['all','unheard'].includes(appState.filter)));
  if(appState.search){const q=normalizeText(appState.search);const exactTitle=rows.filter(({episode})=>normalizeText(episode.titel)===q);const exactAuthor=rows.filter(({episode})=>normalizeText(episode.author)===q);if(exactTitle.length)rows=exactTitle;else if(exactAuthor.length)rows=exactAuthor;}
  rows.sort((a,b)=>{ if (appState.search&&b.search!==a.search) return b.search-a.search; switch(appState.sort){case'nr-desc':return b.episode.nr-a.episode.nr;case'title':return a.episode.titel.localeCompare(b.episode.titel,'de');case'author':return (a.episode.author||'').localeCompare(b.episode.author||'','de')||a.episode.nr-b.episode.nr;case'duration-asc':return (a.episode.durationMin||9999)-(b.episode.durationMin||9999);case'duration-desc':return (b.episode.durationMin||0)-(a.episode.durationMin||0);case'rocky-best':return (a.episode.rockyRanking??999)-(b.episode.rockyRanking??999);case'recommendation':return recommendationScore(b.episode,profile,{useDiversity:false}).total-recommendationScore(a.episode,profile,{useDiversity:false}).total;case'own':{const rank={super:4,plus:3,neutral:2,minus:1};return (rank[statusOf(b.episode.nr).rating]||0)-(rank[statusOf(a.episode.nr).rating]||0)||a.episode.nr-b.episode.nr;}default:return a.episode.nr-b.episode.nr;}}); return rows.map((row)=>row.episode);
}
function renderGroupFilters(){
  $('archiveGroupSelect').value=appState.groupFilter;
  const pool=appState.catalog.filter(e=>matchesArchiveGroup(e,appState.groupFilter));
  const cats=Object.entries(ARCHIVE_CATEGORIES).filter(([k])=>pool.some(e=>episodeCategory(e)===k));
  const valid=['all',...cats.map(([k])=>k),...(['all','central'].includes(appState.groupFilter)?['extras']:[])];
  if(!valid.includes(appState.collectionFilter))appState.collectionFilter='all';
  $('collectionFilter').innerHTML='<option value="all">Alle Kategorien</option>'+(['all','central'].includes(appState.groupFilter)?'<option value="extras">Alle Extras</option>':'')+cats.map(([k,label])=>`<option value="${k}">${esc(label)}</option>`).join('');
  $('collectionFilter').value=appState.collectionFilter;
  $('availabilityFilter').value=appState.availabilityFilter;
}
function renderTagPicker(context){
  const node=$({episodes:'episodeTagPicker',recommendation:'recommendationTagPicker',smart:'smartTagPicker'}[context]);
  if(!node)return;
  const state=appState.tagFilters[context];
  const pool=context==='episodes'?appState.catalog.filter(e=>matchesArchiveGroup(e,appState.groupFilter)):appState.catalog.filter(e=>recommendableEpisode(e)&&matchesArchiveGroup(e,context==='recommendation'?appState.recommendationGroup:$('smartGroup').value));
  const tags=[...new Set([...pool.flatMap(e=>[...(e.themeTags||[]),...(state.includeSecondary?e.secondaryTags||[]:[])]),...state.tags])].sort((a,b)=>a.localeCompare(b,'de'));
  const chip=(tag)=>`<button type="button" class="fk-tag-button ${state.tags.includes(tag)?'active':''}" aria-pressed="${state.tags.includes(tag)}" data-tag-context="${context}" data-filter-tag="${esc(tag)}">${esc(tag)}${state.tags.includes(tag)?' ✓':''}</button>`;
  node.innerHTML=`<div class="fk-tag-controls"><button type="button" class="fk-tag-button ${state.mode==='and'?'active':''}" data-tag-context="${context}" data-tag-mode="and" aria-pressed="${state.mode==='and'}">Alle (UND)</button><button type="button" class="fk-tag-button ${state.mode==='or'?'active':''}" data-tag-context="${context}" data-tag-mode="or" aria-pressed="${state.mode==='or'}">Mindestens eins (ODER)</button><button type="button" class="fk-tag-button ${state.includeSecondary?'active':''}" data-tag-context="${context}" data-tag-secondary="true" aria-pressed="${state.includeSecondary}">Nebenmotive ${state.includeSecondary?'✓':'＋'}</button></div><div class="fk-tag-grid">${tags.map(chip).join('')}</div><div class="fk-tag-footer"><small>${state.tags.length} ausgewählt · Hauptthemen${state.includeSecondary?' und Nebenmotive':''}</small><button type="button" class="text-button" data-tag-context="${context}" data-tag-reset="true">Tags zurücksetzen</button></div>`;
  const count=node.parentElement.querySelector('[data-tag-count]');if(count)count.textContent=state.tags.length?String(state.tags.length):'';
}
function updateTagContext(context){
  renderTagPicker(context);
  if(context==='episodes'){appState.episodeRenderLimit=40;persistFilters();renderEpisodes();}
  if(context==='recommendation'){appState.recommendationNr=null;appState.recommendationSessionHistory=[];setRecommendationNotice('');renderRecommendation();}
}
function tagChipsHtml(episode,limit=Infinity){
  const primary=episode.themeTags??episode.tags??[],secondary=episode.secondaryTags||[];
  return [...primary.map(t=>[t,false]),...secondary.map(t=>[t,true])].slice(0,limit).map(([tag,sub])=>`<button type="button" class="fk-detail-tag ${sub?'secondary-motif':''}" data-open-tag="${esc(tag)}" data-tag-secondary="${sub}" data-tag-episode="${episode.nr}" title="${sub?'Nebenmotiv':'Hauptthema'} – Folgen filtern">${esc(tag)}</button>`).join('');
}
function advancedEpisodeFilters(){
  const chips=[];
  if(appState.collectionFilter!=='all')chips.push(['collection',appState.collectionFilter==='extras'?'Alle Extras':ARCHIVE_CATEGORIES[appState.collectionFilter]||'Kategorie']);
  if(appState.availabilityFilter!=='all')chips.push(['availability',AVAILABILITY_LABELS[appState.availabilityFilter]]);
  for(const [key,value] of [['author',appState.authorFilter],['era',appState.eraFilter],['year',appState.yearFilter]])if(value!=='all')chips.push([key,value]);
  return {chips,tags:appState.tagFilters.episodes.tags};
}
function renderActiveFilters(total){
  const {chips,tags}=advancedEpisodeFilters(), count=chips.length+tags.length;
  const badge=$('episodeFilterCount'),trigger=$('openEpisodeFilters');
  badge.textContent=String(count);badge.classList.toggle('hidden',!count);
  trigger.classList.toggle('is-filtered',Boolean(count));trigger.setAttribute('aria-label',count?'Filter, '+count+' aktiv':'Filter öffnen');
  $('resetAdvancedFilters').disabled=!count&&appState.tagFilters.episodes.mode==='and'&&!appState.tagFilters.episodes.includeSecondary;
  $('archiveGroupSelect').value=appState.groupFilter;
  const sort=$('episodeSort');sort.value=appState.sort;
  $('episodeSortControl').title='Sortierung: '+(sort.selectedOptions[0]?.textContent||'');
  $('episodeSortControl').classList.remove('is-filtered');
  $('showFilteredEpisodes').textContent=total===1?'1 Folge anzeigen':total+' Folgen anzeigen';
  const reset=Boolean(count||appState.groupFilter!=='central'||appState.filter!=='all'||appState.search);
  $('activeFilters').classList.toggle('hidden',!reset);
  $('activeFilters').innerHTML=chips.map(([key,label])=>`<button type="button" data-clear-filter="${key}">${esc(label)} ×</button>`).join('')+tags.map(t=>`<button type="button" data-clear-tag="${esc(t)}">${esc(t)} ×</button>`).join('')+(reset?'<button type="button" class="fk-reset-chip" data-clear-filter="all">Zurücksetzen</button>':'');
}
function resetAdvancedEpisodeFilters(){
  appState.collectionFilter=appState.availabilityFilter=appState.authorFilter=appState.eraFilter=appState.yearFilter='all';
  appState.tagFilters.episodes=normalizeTagFilter();
  appState.episodeRenderLimit=40;populateSelects();persistFilters();renderEpisodes();
}
function announcementCard(episode){
  return '<article class="fk-announcement-card" data-upcoming-release><span class="fk-announcement-art">'+coverImageMarkup(episode,'eager')+'</span><span class="fk-announcement-copy"><small>Angekündigt</small><strong>Erscheint am '+esc(formatDate(episode.releaseDate))+'</strong></span></article>';
}
function episodeCardMarkup(episode,view) {
  if(episode.releasePreview)return announcementCard(episode);
  return view==='detailed'?detailedCard(episode):view==='cover'?coverCard(episode):compactCard(episode);
}
function updateLoadMoreEpisodesButton(total,visibleCount=appState.episodeRenderLimit) {
  $('loadMoreEpisodes').classList.toggle('hidden',visibleCount>=total);
}
function appendMoreEpisodes(count=40) {
  if(archiveCodeSearchMatch()) return;
  const episodes=filteredEpisodes();
  const view=appState.user.settings.episodeView;
  const start=Math.min(appState.episodeRenderLimit,episodes.length);
  const nextLimit=Math.min(start+Math.max(1,Number(count)||40),episodes.length);
  const nextEpisodes=episodes.slice(start,nextLimit);
  if(nextEpisodes.length) {
    $('episodeList').insertAdjacentHTML(
      'beforeend',
      nextEpisodes.map((episode)=>episodeCardMarkup(episode,view)).join('')
    );
  }
  appState.episodeRenderLimit=nextLimit;
  updateLoadMoreEpisodesButton(episodes.length,nextLimit);
}
function renderEpisodes() {
  const view=appState.user.settings.episodeView;
  if(archiveCodeSearchMatch()) {
    $('episodeCount').textContent='1 Sonderfolge';
    $('episodeList').className='episode-list';
    $('episodeList').innerHTML=fourthQuestionMarkSearchCard();
    $('loadMoreEpisodes').classList.add('hidden');
    renderActiveFilters(1);
    $('clearSearch').classList.remove('hidden');
    $$('#statusFilters [data-filter]').forEach((button)=>{const active=button.dataset.filter===appState.filter;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    $$('[data-episode-view]').forEach((button)=>{const active=button.dataset.episodeView===view;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    return;
  }
  const episodes=filteredEpisodes(),visible=episodes.slice(0,appState.episodeRenderLimit);
  $('episodeCount').textContent=`${episodes.length} Folge${episodes.length===1?'':'n'}`;
  $('episodeList').className=`episode-list ${view==='cover'?'cover-view':''}`;
  $('episodeList').innerHTML=visible.length
    ?visible.map((episode)=>episodeCardMarkup(episode,view)).join('')
     :'<div class="info-card">Keine passenden Folgen gefunden. <button type="button" data-clear-filter="all" class="text-button">Alle Filter zurücksetzen</button></div>';
  updateLoadMoreEpisodesButton(episodes.length,visible.length);
  renderActiveFilters(episodes.length);
  $('clearSearch').classList.toggle('hidden',!appState.search);
  $$('#statusFilters [data-filter]').forEach((button)=>{const active=button.dataset.filter===appState.filter;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  $$('[data-episode-view]').forEach((button)=>{const active=button.dataset.episodeView===view;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
}

function renderRanking() {
  $$('#rankingMode [data-ranking]').forEach((button)=>{const active=button.dataset.ranking===appState.ranking;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  const profile=buildTasteProfile();
  let html='';
  if(appState.ranking==='rocky') {
    const list=appState.catalog.filter((episode)=>Number.isFinite(episode.rockyRanking)).sort((a,b)=>a.rockyRanking-b.rockyRanking||a.nr-b.nr);
    const sourceNote=appState.rockyUpdatedAt?`<p class="ranking-source-note">Rocky-Beach-Originalränge (Lücken durch nicht enthaltene Einträge oder Gleichstände möglich) · Stand ${esc(formatDate(appState.rockyUpdatedAt))}</p>`:'';
    html=`<div class="ranking-header" aria-hidden="true"><span>Platz</span><span>Folge</span><span>Ø Note</span></div>`+list.map((episode,index)=>{const place=Number.isFinite(episode.rockyRank)&&episode.rockyRank>0?episode.rockyRank:index+1;return`<article class="ranking-row"><span>${place}</span><button data-open-episode="${episode.nr}"><strong>${esc(episodeTitle(episode))}</strong><small>${metaLine(episode)}</small></button><span class="ranking-value">${episode.rockyRanking.toFixed(2)}</span></article>`;}).join('')+sourceNote;
  } else if(appState.ranking==='mine') {
    const groups={super:[],plus:[],neutral:[],minus:[]};
    for(const episode of appState.catalog){const rating=statusOf(episode.nr).rating;if(rating)groups[rating].push(episode);}
    html=RATING_ORDER.map((rating)=>groups[rating].length?`<h3 class="ranking-group-title">${symbols[rating]} ${RATING_LABELS[rating]} · ${groups[rating].length}</h3>${groups[rating].sort((a,b)=>(a.rockyRanking??999)-(b.rockyRanking??999)).map((episode)=>`<article class="ranking-row mine-row"><button data-open-episode="${episode.nr}"><strong>${esc(episodeTitle(episode))}</strong><small>${metaLine(episode)}</small></button><span class="ranking-chevron">›</span></article>`).join('')}`:'').join('')||'<div class="info-card">Noch keine Folgen bewertet.</div>';
  } else {
    const known=knownStoryKeys();
    const list=appState.catalog.filter((episode)=>recommendableEpisode(episode)&&!statusOf(episode.nr).heard&&matchesDiscovery(episode,'central','unheard',known)).map((episode)=>({episode,score:recommendationScore(episode,profile,{useDiversity:false})})).sort((a,b)=>b.score.total-a.score.total).slice(0,100);
    html=`<div class="ranking-header" aria-hidden="true"><span>Platz</span><span>Folge</span><span>Passung</span></div>`+(list.map((entry,index)=>{const match=matchPresentation(entry.episode,profile,entry.score);return`<article class="ranking-row"><span>${index+1}</span><button data-open-episode="${entry.episode.nr}"><strong>${esc(episodeTitle(entry.episode))}</strong><small>${match.reasons.map(esc).join(' · ')||metaLine(entry.episode)}</small></button><span class="ranking-value">${profile.ratingCount<5?'Tipp':match.scoreValue}</span></article>`;}).join('')||'<div class="info-card">Keine ungehörten Folgen verfügbar.</div>');
  }
  $('rankingList').innerHTML=(appState.ranking==='match'&&profile.ratingCount<5?'<p class="ranking-source-note">Bewerte mindestens fünf unterschiedliche Geschichten für persönliche Passungswerte. Bis dahin zeigen wir allgemeine Tipps.</p>':'')+html;
}

// fk-ui-symbiose-v1: Optimierte Liste ohne Entfernen kuratierter Sammlungen.
function playlistCard(item,curated=false) {
  const playlist=curated?resolveCuratedPlaylist(item):getPlaylist(item.id);
  const stats=playlistStats(playlist.episodes);
  const id=curated?`curated:${item.id}`:item.id;
  const previews=playlist.episodes.filter(e=>coverCandidates(e).length).slice(0,3);
  const art=previews.length?`<span class="fk-collection-art" aria-hidden="true">${previews.map(e=>`<span>${coverImageMarkup(e)}<b>${e.nr>=10000?'✦':e.nr}</b></span>`).join('')}</span>`:'';
  const open=`<button class="playlist-card" data-open-playlist="${esc(id)}">${art||`<span class="playlist-icon">${curated?item.icon:'☷'}</span>`}<span><strong>${esc(curated?item.title:item.name)}</strong><p>${esc((curated?item.description:item.description)||'Eigene Playlist')}</p></span><small>${stats.heard}/${stats.total} gehört · ${stats.total?(stats.unknown?`Mindestens ${stats.duration?formatDuration(stats.duration):'0 Min.'}`:formatDuration(stats.duration)):'Leere Liste'}</small></button>`;
  return curated?open:`<div class="fk-playlist-own">${open}<button class="fk-list-delete" type="button" data-action="delete-playlist" data-playlist-id="${esc(id)}" aria-label="Playlist ${esc(item.name)} löschen" title="Playlist löschen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 10v7m4-7v7"/></svg></button></div>`;
}
let queueView={items:[],epoch:0};
let playlistCardViews=new Map(),playlistDetailView=null,playlistEditorView=null;
function playlistActionView(playlist){
  return {id:playlist.id,epoch:userWriteEpoch(),name:playlist.name,description:playlist.description,
    items:playlist.episodeNrs?.slice()||playlist.episodes.map(episode=>episode.nr),
    revision:playlist.episodeNrs?playlistRevision(playlist):null};
}
function renderPlaylists() {
  queueView={items:appState.user.settings.queue.slice(),epoch:userWriteEpoch()};
  playlistCardViews=new Map(appState.user.playlists.map(playlist=>[playlist.id,playlistActionView(playlist)]));
  const queue=queueView.items.map(getEpisode).filter(Boolean);
  $('queueList').innerHTML=queue.length?queue.map((episode)=>miniRow(episode,true)).join(''):'<p class="muted">Noch keine Folge in „Als Nächstes“.</p>';
  const old=$('playlistGrid');
  const isOpen={essentials:old.querySelector('#fkCuratedEssentials')?.open??true,themes:old.querySelector('#fkCuratedThemes')?.open??false,personal:old.querySelector('#fkCuratedPersonal')?.open??true};
  const mine=appState.user.playlists.length?appState.user.playlists.map((item)=>playlistCard(item)).join(''):'<p class="muted fk-empty-list">Noch keine eigene Playlist. Erstelle eine über „Neue Playlist“.</p>';
  const curated=(type)=>curatedPlaylists(type).filter(item=>type!=='personal'||resolveCuratedPlaylist(item).episodes.length).map((item)=>playlistCard(item,true)).join('');
  old.innerHTML=`<section class="fk-collection"><h2>Deine Sammlung <small>${appState.user.playlists.length}</small></h2><div class="playlist-grid">${mine}</div></section>
    <details id="fkCuratedPersonal" class="fk-curated" ${isOpen.personal?'open':''}><summary><span>Wiederentdecken<small>Aus deinem persönlichen Hörverlauf</small></span><span class="fk-chevron" aria-hidden="true">⌄</span></summary><div class="playlist-grid">${curated('personal')||'<p class="muted fk-empty-list">Hier erscheinen Fälle, die du mindestens 90 Tage nicht mehr gehört hast.</p>'}</div></details>
    <details id="fkCuratedEssentials" class="fk-curated" ${isOpen.essentials?'open':''}><summary><span>★ Essentials<small>Klassiker und wichtige Zusammenhänge</small></span><span class="fk-chevron" aria-hidden="true">⌄</span></summary><div class="playlist-grid">${curated('essentials')}</div></details>
    <details id="fkCuratedThemes" class="fk-curated" ${isOpen.themes?'open':''}><summary><span>Themen<small>Stimmungen, Figuren und besondere Folgen</small></span><span class="fk-chevron" aria-hidden="true">⌄</span></summary><div class="playlist-grid">${curated('themes')}</div></details>`;
}
function playlistSearchResultsHtml(id,query='') {
  const playlist=getPlaylist(id);
  const clean=String(query||'').trim();
  if(!playlist||!clean) return '<p class="muted playlist-search-help">Nach Nummer, Titel, Autor oder Ära suchen.</p>';

  const normalized=normalizeText(clean);
  const existing=new Set(playlist.episodes.map((episode)=>episode.nr));
  const results=appState.catalog
    .filter((episode)=>availableEpisode(episode)&&!existing.has(episode.nr))
    .map((episode)=>{
      const number=String(episode.nr);
      const hay=normalizeText(`${number} ${episode.titel} ${episode.author||''} ${episode.era||''} ${(episode.tags||[]).join(' ')}`);
      let score=Math.max(searchScore(episode,clean),relationSearchScore(episode,clean));
      if(number===clean) score+=500;
      else if(number.startsWith(clean)) score+=220;
      if(normalized&&hay.includes(normalized)) score=Math.max(score,135);
      return {episode,score};
    })
    .filter((entry)=>entry.score>0)
    .sort((a,b)=>b.score-a.score||a.episode.nr-b.episode.nr)
    .slice(0,12);

  if(!results.length) return '<p class="muted playlist-search-help">Keine noch nicht enthaltene Folge gefunden.</p>';

  return results.map(({episode})=>`<article class="playlist-search-result"><button data-open-episode="${episode.nr}"><strong>${episodeTitle(episode)}</strong><small>${metaLine(episode)}</small></button><button data-action="playlist-add" data-playlist-id="${esc(id)}" data-nr="${episode.nr}" aria-label="${esc(episode.titel)} hinzufügen">＋</button></article>`).join('');
}
function renderPlaylistSearchResults(id) {
  const target=$('playlistEpisodeSearchResults');
  if(!target) return;
  target.innerHTML=playlistSearchResultsHtml(id,appState.playlistSearch);
  const clear=$('clearPlaylistEpisodeSearch');
  if(clear) clear.classList.toggle('hidden',!appState.playlistSearch);
}
function renderPlaylistDetail(id) {
  const playlist=getPlaylist(id); if (!playlist) return;
  if(appState.currentPlaylistId!==id) appState.playlistSearch='';
  appState.currentPlaylistId=id;
  playlistDetailView=playlistActionView(playlist);

  const stats=playlistStats(playlist.episodes);
  const personal=!String(id).startsWith('curated:')?id:null;
  const suggestions=personal?playlistSuggestions(personal):[];
  const searchSection=personal?`<section class="detail-section playlist-add-section"><h3>Folgen hinzufügen</h3><div class="playlist-episode-search"><input id="playlistEpisodeSearch" type="search" value="${esc(appState.playlistSearch)}" placeholder="Folge, Nummer, Autor oder Ära"><button id="clearPlaylistEpisodeSearch" class="icon-button subtle ${appState.playlistSearch?'':'hidden'}" data-action="clear-playlist-search" aria-label="Playlist-Suche leeren">×</button></div><div id="playlistEpisodeSearchResults" class="playlist-search-results">${playlistSearchResultsHtml(personal,appState.playlistSearch)}</div></section>`:'';

  $('playlistDialogTitle').innerHTML=`<span class="eyebrow">${personal?'Playlist':'Kuratierte Liste'}</span><div class="fk-inline-heading"><h2>${esc(playlist.name||playlist.title)}</h2>${personal?`<button class="fk-inline-pencil" data-action="inline-playlist-edit" data-field="name" data-playlist-id="${esc(personal)}" type="button" aria-label="Playlist-Namen bearbeiten">✎</button>`:''}</div>`;
  $('playlistDialogBody').innerHTML=`<section class="playlist-detail-hero"><div class="fk-inline-desc"><p>${esc(playlist.description||'Keine Beschreibung')}</p>${personal?`<button class="fk-inline-pencil" data-action="inline-playlist-edit" data-field="description" data-playlist-id="${esc(personal)}" type="button" aria-label="Beschreibung bearbeiten">✎</button>`:''}</div><div class="progress-track"><span style="width:${stats.total?stats.heard/stats.total*100:0}%"></span></div><strong>${stats.heard} von ${stats.total} gehört</strong><small>${stats.total?(stats.unknown?`Mindestens ${stats.duration?formatDuration(stats.duration):'0 Min.'} gesamt · ${stats.unknown} ohne Laufzeit`:`${formatDuration(stats.duration)} gesamt`):'Leere Liste'} · ${stats.heard===stats.total?'0 Min. offen':stats.unknownRemaining?`Mindestens ${stats.remaining?formatDuration(stats.remaining):'0 Min.'} offen · ${stats.unknownRemaining} ohne Laufzeit`:`${formatDuration(stats.remaining)} offen`}</small><div class="button-row"><button data-action="queue-playlist" data-playlist-id="${esc(id)}" class="button primary">＋ Alles als Nächstes</button><button data-action="share-playlist" data-playlist-id="${esc(id)}" class="button secondary">Teilen</button></div></section>${searchSection}<section class="detail-section"><h3>Folgen</h3><div class="playlist-items">${playlist.episodes.length?playlist.episodes.map((episode)=>`<article class="playlist-item"><button data-open-episode="${episode.nr}"><span>${episode.nr>=10000?'✦':episode.nr}</span><strong>${esc(episode.titel)}</strong><small>${formatDuration(episode.durationMin)}</small></button>${personal?`<div><button data-action="playlist-up" data-playlist-id="${esc(personal)}" data-nr="${episode.nr}" aria-label="${esc(episode.titel)} nach oben verschieben">↑</button><button data-action="playlist-down" data-playlist-id="${esc(personal)}" data-nr="${episode.nr}" aria-label="${esc(episode.titel)} nach unten verschieben">↓</button><button data-action="playlist-remove" data-playlist-id="${esc(personal)}" data-nr="${episode.nr}" aria-label="${esc(episode.titel)} aus Playlist entfernen">×</button></div>`:''}</article>`).join(''):'<p class="muted">Diese Liste ist leer.</p>'}</div></section>${suggestions.length?`<section class="detail-section"><h3>Passt dazu</h3><div class="suggestion-list">${suggestions.map((entry)=>`<article><button data-open-episode="${entry.episode.nr}"><strong>${episodeTitle(entry.episode)}</strong><small>${entry.reasons.map(esc).join(' · ')||metaLine(entry.episode)}</small></button><button data-action="playlist-add" data-playlist-id="${esc(personal)}" data-nr="${entry.episode.nr}">＋</button></article>`).join('')}</div></section>`:''}`;
  openDialog('playlistDialog');
}
function startInlinePlaylistEdit(id,field) {
  if(!['name','description'].includes(field)) return;
  const shown=playlistDetailView?.id===id?playlistDetailView:null;
  const wrapper=field==='name'?$('playlistDialogTitle')?.querySelector('.fk-inline-heading'):$('playlistDialogBody')?.querySelector('.fk-inline-desc');
  if(!shown||!wrapper||wrapper.querySelector('form')) return;
  const previous=wrapper.innerHTML;
  const original=String(shown[field]||'');
  const form=document.createElement('form');
  form.className='fk-inline-form';
  const fieldEl=document.createElement(field==='name'?'input':'textarea');
  fieldEl.value=original;fieldEl.maxLength=field==='name'?60:240;
  fieldEl.required=field==='name';fieldEl.setAttribute('aria-label',field==='name'?'Playlist-Name':'Playlist-Beschreibung');
  if(field==='description') fieldEl.rows=3;
  const controls=document.createElement('div');controls.className='fk-inline-controls';
  const submit=document.createElement('button');submit.className='button primary';submit.type='submit';submit.textContent='Speichern';
  const cancel=document.createElement('button');cancel.className='button secondary';cancel.type='button';cancel.textContent='Abbrechen';
  controls.append(submit,cancel);form.append(fieldEl,controls);
  wrapper.replaceChildren(form);
  const abort=()=>{if(form.isConnected)wrapper.innerHTML=previous;};
  cancel.addEventListener('click',abort);
  fieldEl.addEventListener('keydown',(event)=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();abort();}
    if(event.key==='Enter'&&(field==='name'||event.ctrlKey||event.metaKey)){event.preventDefault();form.requestSubmit();}
  });
  form.addEventListener('submit',async(event)=>{
    event.preventDefault();
    const value=fieldEl.value.trim();
    if(field==='name'){
      if(!value){toast('Bitte einen Playlist-Namen eingeben.','warning');fieldEl.focus();return;}
    }
    const scroll=$('playlistDialogBody')?.scrollTop||0;
    try{
      await commitPersonalAction(user=>{
        if(field==='name'&&user.playlists.some(other=>other.id!==id&&normalizeText(other.name)===normalizeText(value)))
          throw conflictError('Eine Playlist mit diesem Namen existiert bereits.');
        return editPlaylistInUser(user,id,{[field]:value},shown);
      },{expectedEpoch:shown.epoch,capture:false});
    }catch(error){toast(error.message,'warning');return;}
    renderPlaylists();renderPlaylistDetail(id);
    if($('playlistDialogBody'))$('playlistDialogBody').scrollTop=scroll;
    toast(field==='name'?'Playlist umbenannt.':'Beschreibung gespeichert.');
  });
  fieldEl.focus();fieldEl.select();
}

function openPlaylistEditor(id=null,seedNr=null) {
  const playlist=id?appState.user.playlists.find((item)=>item.id===id):null; $('playlistEditorTitle').textContent=playlist?'Playlist bearbeiten':'Playlist erstellen'; $('playlistEditorId').value=playlist?.id||''; $('playlistEditorSeedNr').value=seedNr||''; $('playlistName').value=playlist?.name||''; $('playlistDescription').value=playlist?.description||''; openDialog('playlistEditorDialog'); setTimeout(()=>$('playlistName').focus(),100);
  playlistEditorView=playlist?playlistActionView(playlist):{epoch:userWriteEpoch()};
}

function smartPlaylistOptionsFromForm() {
  return {
    collection:$('smartGroup').value,...appState.tagFilters.smart,
    name:$('smartName').value,
    targetMinutes:(Number($('smartHours').value)||0)*60+(Number($('smartMinutes').value)||0),
    mood:$('smartMood').value,
    status:$('smartStatus').value,
    author:$('smartAuthor').value,
    continuity:$('smartContinuity').checked,
  };
}
function smartProposalSignature(values=[]) {
  return [...new Set(values.map(Number).filter(Number.isFinite))].sort((a,b)=>a-b).join(',');
}
function renderSmartPlaylistPreview() {
  const draft=appState.smartPlaylistDraft; if (!draft) return;
  const difference=draft.duration-draft.targetMinutes;
  const differenceText=Math.abs(difference)<=5?'nahezu genau passend':difference>0?`${difference} Min. länger als geplant`:`${Math.abs(difference)} Min. kürzer als geplant`;
  const variationText=draft.cooldownRelaxed
    ? 'Die Auswahl war eng. Der Cooldown wurde deshalb teilweise gelockert, dieselbe reine Umsortierung bleibt aber ausgeschlossen.'
    : 'Bei „Andere Vorschläge“ werden die letzten zwei verworfenen Zusammenstellungen vorübergehend gemieden.';
  const connection=draft.continuity;
  const continuityHtml=connection?.enabled
    ?connection.used
      ?`<section class="smart-continuity-card"><span class="smart-continuity-icon">⌁</span><div><small>${esc(connection.type||'Zusammenhang')}</small><strong>${esc(connection.title)}</strong><p>${connection.episodeNrs.length} verbundene Folgen bilden den Kern dieses Vorschlags.</p></div></section>`
      :`<section class="smart-continuity-card subtle"><span class="smart-continuity-icon">⌁</span><div><small>Zusammenhänge beachten</small><strong>Keine passende Gruppe für diese Auswahl</strong><p>${esc(connection.reason||'Die übrigen Filter und die Zielzeit waren zu eng.')}</p></div></section>`
    :'';
  $('smartPlaylistDialogTitle').innerHTML=`<span class="eyebrow">Smart Playlist · Vorschau</span><h2>${esc(draft.name)}</h2>`;
  $('smartPlaylistPreview').innerHTML=`<section class="smart-preview-hero"><div class="smart-preview-stats"><div><strong>${draft.episodes.length}</strong><span>Folgen</span></div><div><strong>${formatDuration(draft.duration)}</strong><span>Vorschlag</span></div><div><strong>${formatDuration(draft.targetMinutes)}</strong><span>Zielzeit</span></div></div><p>${esc(differenceText)}. Es wird noch nichts gespeichert.</p></section>${continuityHtml}<section class="smart-preview-list" aria-label="Vorgeschlagene Folgen">${draft.episodes.map((episode,index)=>`<article class="smart-preview-item"><button class="smart-preview-main" data-open-episode="${episode.nr}" aria-label="Details zu ${esc(episode.titel)} öffnen"><span class="smart-preview-position">${index+1}</span><span class="smart-preview-copy"><strong>${esc(episodeTitle(episode))}</strong><small>${metaLine(episode)}</small></span></button><button class="icon-button subtle" data-action="smart-remove" data-nr="${episode.nr}" aria-label="${esc(episode.titel)} aus dem Vorschlag entfernen">×</button></article>`).join('')||'<div class="info-card">Der Vorschlag enthält keine Folgen mehr.</div>'}</section><div class="smart-preview-actions"><button class="button secondary full" data-action="smart-regenerate">Andere Vorschläge</button><small class="smart-regenerate-hint">${esc(variationText)}</small><div class="button-row"><button class="button secondary" data-action="smart-queue" ${draft.episodes.length?'':'disabled'}>Als Nächstes übernehmen</button><button class="button primary" data-action="smart-save" ${draft.episodes.length?'':'disabled'}>Playlist speichern</button></div></div>`;
}
async function createSmartPlaylistPreview(options=smartPlaylistOptionsFromForm(),{regenerate=false}={}) {
  if (smartPlaylistBusy) return; smartPlaylistBusy=true;
  const previousDraft=appState.smartPlaylistDraft;
  const currentRound=regenerate?[...(previousDraft?.episodeNrs||[])]:[];
  let proposalHistory=regenerate?[...(appState.smartPlaylistHistory||[])]:[];
  if (currentRound.length) {
    const currentSignature=smartProposalSignature(currentRound);
    proposalHistory=proposalHistory.filter((round)=>smartProposalSignature(round)!==currentSignature);
    proposalHistory.push(currentRound);
    proposalHistory=proposalHistory.slice(-2);
  }
  appState.smartPlaylistHistory=proposalHistory;
  setSmartPlannerButtonLoading(!regenerate); renderSmartPlaylistLoading(regenerate); openDialog('smartPlaylistDialog');
  const started=performance.now(),epoch=userWriteEpoch();
  try {
    await waitForPaint();
    const result=generateSmartPlaylist(options,{recentProposals:proposalHistory});
    const remaining=180-(performance.now()-started); if (remaining>0) await wait(remaining);
    if (!result) {
      if (previousDraft) {
        appState.smartPlaylistDraft=previousDraft;
        renderSmartPlaylistPreview();
        toast('Mit diesen Filtern wurde keine wirklich andere Kombination gefunden.','warning');
      } else {
        closeDialog('smartPlaylistDialog');
        toast('Für diese Auswahl wurden keine passenden Vorschläge gefunden.','warning');
      }
      return;
    }
    appState.smartPlaylistOptions=options; appState.smartPlaylistDraft={...result,epoch}; if($('toast')?.dataset.type==='warning')hideToast(); renderSmartPlaylistPreview();
    if (regenerate) {
      const count=Number(result.newEpisodes)||0;
      if (count>=result.episodes.length) toast('Komplett neuer Vorschlag.');
      else if (count>0) toast(`${count} neue Folge${count===1?'':'n'} im Vorschlag.`);
      else toast('Neue Zusammenstellung gefunden.');
    }
  } finally {
    $('smartPlaylistPreview')?.removeAttribute('aria-busy'); setSmartPlannerButtonLoading(false); smartPlaylistBusy=false;
  }
}
function profileSummary(insights,count) {
  if (count<2) return 'Bewerte ein paar bekannte Folgen. Danach kann Die Fallkartei deinen Hörgeschmack deutlich besser erklären und berücksichtigen.';
  const parts=[]; if (insights.tags[0]) parts.push(`Du magst besonders ${insights.tags.slice(0,2).map((item)=>item.label).join(' und ')}`); if (insights.authors[0]) parts.push(`${insights.authors[0].label} passt überdurchschnittlich gut zu dir`); if (insights.characters[0]) parts.push(`Fälle mit ${insights.characters[0].label} fallen positiv auf`); return `${parts.join('. ')}${parts.length?'.':''}`;
}
function automaticProfileFavorites() {
  const rank={super:4,plus:3,neutral:2,minus:1};
  return appState.catalog.filter((episode)=>['plus','super'].includes(statusOf(episode.nr).rating)).sort((a,b)=>(rank[statusOf(b.nr).rating]||0)-(rank[statusOf(a.nr).rating]||0)||(a.rockyRanking??999)-(b.rockyRanking??999)||a.nr-b.nr);
}
function resolvedProfileFavorites() {
  const manual=[...new Set((appState.user.settings.profileFavoriteNrs||[]).map(Number).filter(Number.isFinite))].map(getEpisode).filter(Boolean).slice(0,3);
  const selected=new Set(manual.map((episode)=>episode.nr));
  const automatic=automaticProfileFavorites().filter((episode)=>!selected.has(episode.nr));
  return [...manual,...automatic].slice(0,3);
}
function collectionProgressData(){
  const groups=[['Hauptreihe',e=>episodeCategory(e)==='main'&&completionEligibleEpisode(e)],['Adventskalender',e=>episodeCategory(e)==='advent'&&completionEligibleEpisode(e)],['Weitere Specials',e=>episodeGroup(e)==='specials'&&episodeCategory(e)!=='advent'&&availableEpisode(e)],['Neuvertonungen',e=>episodeGroup(e)==='remakes'&&availableEpisode(e)],['Archiv (freiwillig)',e=>episodeGroup(e)==='archive']];
  return groups.map(([label,match])=>{const items=appState.catalog.filter(match),heard=items.filter(e=>statusOf(e.nr).heard).length;return {label,heard,total:items.length,percent:completionPercent(heard,items.length)};});
}
function profileSnapshot() {
  const profile=buildTasteProfile(),insights=topProfileInsights(profile),available=appState.catalog.filter(completionEligibleEpisode);
  const statuses=Object.values(appState.user.episodes),actualHeard=available.filter((episode)=>statusOf(episode.nr).heard).length;
  const heard=appState.debugArchivePreview?available.length:actualHeard;
  const ratings=statuses.filter((status)=>status.rating).length;
  const listens=appState.user.history.length;
  const reheard=statuses.filter((status)=>(status.listenCount||0)>1).length;
  const hours=Math.round(appState.user.history.reduce((sum,item)=>sum+(getEpisode(item.nr)?.durationMin||0),0)/60);
  const ratingCounts={minus:0,neutral:0,plus:0,super:0}; for(const status of statuses)if(status.rating)ratingCounts[status.rating]=(ratingCounts[status.rating]||0)+1;
  const displayName=cleanProfileName(appState.user.settings.profileName),initials=profileInitials(displayName),favorites=resolvedProfileFavorites();
  return {
    profile,insights,heard,actualHeard,total:available.length,
    percent:completionPercent(heard,available.length),
    ratings,listens,reheard,hours,ratingCounts,favorites,displayName,initials,
    collections:collectionProgressData(),
    mostListened:appState.catalog.map(e=>({episode:e,count:Number(statusOf(e.nr).listenCount)||0})).filter(x=>x.count>1).sort((a,b)=>b.count-a.count||a.episode.nr-b.episode.nr)[0]||null,
    archiveUnlocked:archiveUnlocked(),
    archiveUnlockedAt:archiveDate(),
    archiveUnlockTotal:appState.debugArchivePreview?available.length:appState.user.settings.archiveUnlockTotal,
    archiveDossierFoundAt:appState.user.settings.archiveDossierFoundAt,
    archiveGoldBackgroundUnlocked:Boolean(appState.user.settings.archiveDossierFoundAt),
    archiveShareStyle:appState.user.settings.archiveDossierFoundAt&&appState.user.settings.archiveShareStyle==='gold'?'gold':'normal',
    fourthQuestionMarkUnlocked:Boolean(appState.user.settings.fourthQuestionMarkUnlockedAt),
    fourthQuestionMarkUnlockedAt:appState.user.settings.fourthQuestionMarkUnlockedAt,
    debugArchive:appState.debugArchivePreview,
  };
}
function roundedRect(ctx,x,y,width,height,radius,fill,stroke=null) {
  const r=Math.min(radius,width/2,height/2); ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+width,y,x+width,y+height,r); ctx.arcTo(x+width,y+height,x,y+height,r); ctx.arcTo(x,y+height,x,y,r); ctx.arcTo(x,y,x+width,y,r); ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();} if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}
}
function drawWrappedText(ctx,text,x,y,maxWidth,lineHeight,maxLines=3) {
  const words=String(text||'').split(/\s+/).filter(Boolean),lines=[];
  let line='';
  for(const word of words){
    const candidate=line?line+' '+word:word;
    if(ctx.measureText(candidate).width<=maxWidth){line=candidate;continue;}
    if(line){lines.push(line);line='';}
    let rest=word;
    while(rest&&ctx.measureText(rest).width>maxWidth){
      let count=rest.length;
      while(count>1&&ctx.measureText(rest.slice(0,count)).width>maxWidth)count--;
      lines.push(rest.slice(0,count));rest=rest.slice(count);
    }
    line=rest;
  }
  if(line)lines.push(line);
  const clipped=lines.length>maxLines;
  const visible=lines.slice(0,maxLines);
  if(clipped&&visible.length){
    let last=visible[visible.length-1];
    while(last&&ctx.measureText(last+'…').width>maxWidth)last=last.slice(0,-1);
    visible[visible.length-1]=last.trimEnd()+'…';
  }
  visible.forEach((entry,index)=>ctx.fillText(entry,x,y+index*lineHeight));
  return visible.length*lineHeight;
}
// Choose actual decoded image quality rather than the order of the sources.
function profileCoverUrls(episode){
  const originals=coverCandidates(episode).filter(u=>/^https?:\/\//i.test(u));
  const large=originals.flatMap(url=>{
    try{
      const u=new URL(url);
      if(!/(^|\.)mzstatic\.com$/i.test(u.hostname))return [];
      const path=u.pathname.replace(/\/\d+x\d+(?:bb|-\d+)?\.(jpg|jpeg|png)$/i,'/1200x1200bb.$1');
      if(path===u.pathname)return [];
      u.pathname=path;return [u.href];
    }catch{return [];}
  });
  return [...new Set([...large,...originals])].slice(0,12);
}
function bestProfileCover(images,target=520){
  const score=img=>{
    const w=Number(img.naturalWidth),h=Number(img.naturalHeight);
    const short=Math.min(w,h),ratio=short/Math.max(w,h);
    // Adequate square originals beat oversized, non-square images; don't
    // reward arbitrary upscaling beyond the output's useful resolution.
    return Math.min(short,target*1.5)*(0.65+0.35*ratio);
  };
  return images.filter(img=>img&&img.naturalWidth>0&&img.naturalHeight>0).sort((a,b)=>score(b)-score(a))[0]||null;
}
async function profileExportCover(episode){
  const load=url=>new Promise(resolve=>{
    const img=new Image();let settled=false;
    const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);img.onload=img.onerror=null;resolve(value);};
    const timer=setTimeout(()=>finish(null),4500);
    img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
    img.onload=()=>{try{const probe=document.createElement('canvas');probe.width=probe.height=1;const ctx=probe.getContext('2d');ctx.drawImage(img,0,0,1,1);ctx.getImageData(0,0,1,1);finish(img);}catch{finish(null);}};
    img.onerror=()=>finish(null);img.src=url;
  });
  const urls=profileCoverUrls(episode);
  const candidates=await Promise.all(urls.map(load));
  let best=bestProfileCover(candidates);
  // If existing sources are small or rectangular, try the matching album
  // via its catalog Apple Music ID (never search by approximate title).
  if((!best||Math.min(best.naturalWidth,best.naturalHeight)<520||Math.min(best.naturalWidth,best.naturalHeight)/Math.max(best.naturalWidth,best.naturalHeight)<.96)&&episode.appleMusicUrl&&typeof lookupEpisodeArtwork==='function'){
    let timer;const lookup=await Promise.race([lookupEpisodeArtwork(episode).catch(()=>''),new Promise(resolve=>{timer=setTimeout(()=>resolve(''),3500);})]);clearTimeout(timer);
    if(lookup){const more=profileCoverUrls({coverUrl:lookup}).filter(u=>!urls.includes(u));best=bestProfileCover([best,...await Promise.all(more.map(load))]);}
  }
  if(!best&&urls.length)best=bestProfileCover(await Promise.all(urls.map(load)));
  return best;
}
function profileExportLayout(data){
  const taste=[['LIEBLINGSTHEMEN',data.insights.tags.slice(0,3).map(x=>x.label).join(' · ')],['LIEBLINGSAUTOR',data.insights.authors[0]?.label],['BEVORZUGTE FIGUR',data.insights.characters[0]?.label]].filter(([,v])=>v);
  const collections=data.collections.filter(p=>p.label!=='Archiv (freiwillig)'&&p.total>0);
  let y=535;
  const blocks={};
  if(collections.length){blocks.collections=y;y+=38+collections.length*43+20;}
  if(data.ratings){blocks.ratings=y;y+=139;}
  if(taste.length){blocks.taste=y;y+=183;}
  if(data.favorites.length){blocks.favorites=y;y+=382;}
  if(data.mostListened){blocks.most=y;y+=114;}
  if(data.archiveUnlocked){blocks.badges=y;y+=210;}
  return {taste,collections,blocks,height:y+80};
}
async function profileImageBlob() {
  const data=profileSnapshot(),layout=profileExportLayout(data),{height,blocks}=layout;
  const coverEpisodes=[...data.favorites.slice(0,3),...(data.mostListened?[data.mostListened.episode]:[])];
  const covers=await Promise.all(coverEpisodes.map(profileExportCover));
  const missing=covers.filter((image,index)=>!image&&coverCandidates(coverEpisodes[index]).length).length;
  if(missing&&typeof confirmAction==='function'&&!await confirmAction({title:'Cover konnten nicht geladen werden',text:`${missing===1?'Ein Cover fehlt':`${missing} Cover fehlen`} trotz erneutem Ladeversuch. Du kannst abbrechen und es erneut versuchen oder das Bild mit Platzhaltern speichern.`,accept:'Mit Platzhaltern exportieren'}))throw Object.assign(new Error('Export abgebrochen'),{name:'AbortError'});
  const canvas=document.createElement('canvas'),scale=2;canvas.width=1080*scale;canvas.height=height*scale;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas wird von diesem Browser nicht unterstützt.');
  ctx.scale(scale,scale);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  const archive=data.archiveUnlocked,goldBackground=archive&&data.archiveGoldBackgroundUnlocked&&data.archiveShareStyle==='gold';
  const outerLine=goldBackground?'#a98339':'#344255',innerLine=goldBackground?'rgba(221,186,101,.24)':'rgba(121,145,180,.13)',sectionColor=goldBackground?'#e1c47d':'#eef1f5',muted=goldBackground?'#b1a384':'#a7b2c2',cardFill=goldBackground?'#201c15':'#161e2a',cardStroke=goldBackground?'#574827':'#303e50',accent=goldBackground?'#e1c47d':'#9ab8e2';
  const font='-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
  const draw=(value,x,y,size=23,weight=650,color='#eef1f5',maxWidth=928)=>{
    ctx.fillStyle=color;ctx.font=weight+' '+size+'px '+font;
    let str=String(value??'');if(ctx.measureText(str).width>maxWidth){while(str.length>1&&ctx.measureText(str+'…').width>maxWidth)str=str.slice(0,-1);str=str.trimEnd()+'…';}
    ctx.fillText(str,x,y);
  };
  const heading=(label,y)=>draw(label,76,y,23,850,sectionColor);
  const bar=(x,y,w,h,percent)=>{roundedRect(ctx,x,y,w,h,h/2,cardStroke);const fill=w*Math.max(0,Math.min(100,percent))/100;if(fill>0)roundedRect(ctx,x,y,fill,h,Math.min(h/2,fill/2),accent);};
  const bg=ctx.createLinearGradient(0,0,1080,height);bg.addColorStop(0,goldBackground?'#252014':'#172235');bg.addColorStop(.5,'#090c12');bg.addColorStop(1,goldBackground?'#18140b':'#101722');ctx.fillStyle=bg;ctx.fillRect(0,0,1080,height);
  const glow=ctx.createRadialGradient(960,70,0,960,70,650);glow.addColorStop(0,goldBackground?'rgba(207,160,57,.22)':'rgba(59,104,174,.22)');glow.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,1080,650);
  roundedRect(ctx,25,25,1030,height-50,38,'rgba(0,0,0,0)',outerLine);roundedRect(ctx,39,39,1002,height-78,31,'rgba(0,0,0,0)',innerLine);
  draw(data.displayName?'HÖRPROFIL VON '+data.displayName.toLocaleUpperCase('de-DE'):'MEIN HÖRPROFIL',76,88,21,800,muted,780);
  draw('DIE FALLKARTEI',76,149,53,900,'#f7f8fa',780);
  draw('Persönliche Hörstatistik',78,187,23,600,muted,780);
  if(data.initials){roundedRect(ctx,892,72,108,108,54,cardFill,outerLine);ctx.textAlign='center';draw(data.initials,946,140,38,900);ctx.textAlign='left';}
  const cx=174,cy=279,radius=75;
  ctx.lineWidth=13;ctx.lineCap='round';ctx.strokeStyle=cardStroke;ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.stroke();
  if(data.percent>0){ctx.strokeStyle=accent;ctx.beginPath();ctx.arc(cx,cy,radius,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(100,data.percent)/100);ctx.stroke();}
  ctx.lineCap='butt';ctx.textAlign='center';draw(data.percent+'%',cx,cy+14,44,900);ctx.textAlign='left';
  draw(data.heard+' / '+data.total,292,260,52,900);draw('Hauptreihe + Adventskalender',294,301,25,650,muted);
  draw(Math.max(0,data.total-data.heard)+' noch offen',294,337,23,650,accent);
  const stats=[['Bewertet',data.ratings],['Hörstunden',data.hours],['Mehrfach gehörte Folgen',data.reheard]];
  stats.forEach(([label,value],i)=>{const x=76+i*318;roundedRect(ctx,x,378,292,100,19,cardFill,cardStroke);draw(value,x+22,424,36,900);draw(label,x+22,455,18,650,muted,248);});
  if(blocks.collections!=null){const y=blocks.collections;heading('SAMMLUNGSFORTSCHRITT',y);
    layout.collections.forEach((p,i)=>{const yy=y+34+i*43;draw(p.label,76,yy,21,700);ctx.textAlign='right';draw(p.heard+' / '+p.total+' · '+p.percent+' %',1004,yy,20,650,muted);ctx.textAlign='left';bar(76,yy+11,928,7,p.percent);});
  }
  if(blocks.ratings!=null){const y=blocks.ratings;heading('MEINE BEWERTUNGEN',y);const keys=['minus','neutral','plus','super'],colors=['#ffb3b8','#e3e4e7','#b9ddff','#ffe38a'];let offset=76;
    ctx.save();roundedRect(ctx,76,y+20,928,18,9,cardStroke);ctx.clip();
    keys.forEach((k,i)=>{const w=928*data.ratingCounts[k]/data.ratings;ctx.fillStyle=colors[i];ctx.fillRect(offset,y+20,w,18);offset+=w;});ctx.restore();
    keys.forEach((k,i)=>{const x=76+i*232;roundedRect(ctx,x,y+57,12,12,6,colors[i]);draw(RATING_LABELS[k],x+22,y+69,19,650,muted);draw(data.ratingCounts[k],x+22,y+101,25,850);});
  }
  if(blocks.taste!=null){const y=blocks.taste;heading('MEIN GESCHMACK',y);const w=(928-(layout.taste.length-1)*18)/layout.taste.length;
    layout.taste.forEach(([label,value],i)=>{const x=76+i*(w+18);roundedRect(ctx,x,y+20,w,135,16,cardFill);draw(label,x+18,y+46,15,800,muted,w-36);ctx.fillStyle='#f1f3f6';ctx.font='800 24px '+font;drawWrappedText(ctx,value,x+18,y+78,w-36,27,3);});
  }
  const paintCover=(img,episode,x,y,size)=>{
    if(img&&img.naturalWidth>0&&img.naturalHeight>0){
      const scale=Math.min(size/img.naturalWidth,size/img.naturalHeight),iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;
      const left=x+(size-iw)/2,top=y+(size-ih)/2;
      ctx.save();roundedRect(ctx,left,top,iw,ih,10,null);ctx.clip();ctx.drawImage(img,left,top,iw,ih);ctx.restore();
    }else{roundedRect(ctx,x,y,size,size,12,cardFill);ctx.textAlign='center';draw('AKTE '+(episode.nr>=10000?'✦':episode.nr),x+size/2,y+size/2+8,Math.min(27,size*.23),850,accent,size-12);ctx.textAlign='left';}
  };
  if(blocks.favorites!=null){const y=blocks.favorites;heading('MEINE TOP '+data.favorites.length,y);const w=292,size=244;
    data.favorites.slice(0,3).forEach((e,i)=>{const x=(1080-(data.favorites.length*w+(data.favorites.length-1)*26))/2+i*(w+26),top=y+22;
      paintCover(covers[i],e,x+24,top,size);
      draw(episodeTypeLabel(e),x+24,top+size+30,18,750,accent,size);ctx.fillStyle='#f2f4f7';ctx.font='800 23px '+font;drawWrappedText(ctx,e.titel,x+24,top+size+59,size,26,2);
    });
  }
  if(blocks.most!=null){const y=blocks.most;heading('MEISTGEHÖRT',y);const e=data.mostListened.episode;
    paintCover(covers[data.favorites.slice(0,3).length],e,76,y+17,62);
    draw(e.titel,155,y+42,23,800,'#f2f4f7',610);
    draw(episodeTypeLabel(e),155,y+69,18,650,muted,610);ctx.textAlign='right';draw(data.mostListened.count+'× gehört',1004,y+49,22,650,accent,210);ctx.textAlign='left';
  }
  if(archive){ctx.save();ctx.translate(0,blocks.badges-1035);
  if(archive){
    ctx.fillStyle=sectionColor;
    ctx.font='850 22px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
    ctx.fillText(data.fourthQuestionMarkUnlocked?'AUSZEICHNUNGEN':'AUSZEICHNUNG',76,1035);

    if(data.fourthQuestionMarkUnlocked){
      const badgeY=1063,badgeH=150,badgeGap=18,badgeW=(928-badgeGap)/2;

      // Archivgold – gleiche Typografie/Wertigkeit wie das zweite Badge.
      const agX=76;
      const agGradient=ctx.createLinearGradient(agX,badgeY,agX+badgeW,badgeY+badgeH);
      agGradient.addColorStop(0,'rgba(61,44,15,.98)');
      agGradient.addColorStop(.55,'rgba(37,29,16,.98)');
      agGradient.addColorStop(1,'rgba(18,17,14,.98)');
      roundedRect(ctx,agX,badgeY,badgeW,badgeH,25,agGradient,'#a98235');

      roundedRect(ctx,agX+18,badgeY+20,88,88,22,'rgba(86,62,19,.92)','#bd9340');
      ctx.textAlign='center';
      ctx.fillStyle='#f1d37c';
      ctx.font='900 22px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.fillText('100%',agX+62,badgeY+72);
      ctx.textAlign='left';

      ctx.fillStyle='#f2d47a';
      ctx.font='900 27px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.fillText('ARCHIVGOLD',agX+126,badgeY+57);

      ctx.fillStyle='#a99b79';
      ctx.font='650 14px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.fillText('Vollständiges Archiv',agX+126,badgeY+86);

      // Viertes Fragezeichen – ein einziges, großes, ästhetisches Fragezeichen.
      const fqX=76+badgeW+badgeGap;
      const fqGradient=ctx.createLinearGradient(fqX,badgeY,fqX+badgeW,badgeY+badgeH);
      fqGradient.addColorStop(0,'rgba(17,26,40,.99)');
      fqGradient.addColorStop(.55,'rgba(27,43,64,.99)');
      fqGradient.addColorStop(1,'rgba(12,18,28,.99)');
      roundedRect(ctx,fqX,badgeY,badgeW,badgeH,25,fqGradient,'#789cc9');

      const qGlow=ctx.createRadialGradient(fqX+62,badgeY+66,2,fqX+62,badgeY+66,74);
      qGlow.addColorStop(0,'rgba(185,218,255,.24)');
      qGlow.addColorStop(1,'rgba(185,218,255,0)');
      ctx.fillStyle=qGlow;
      ctx.fillRect(fqX+10,badgeY+10,110,116);

      roundedRect(ctx,fqX+18,badgeY+20,88,88,22,'rgba(7,14,24,.78)','#5678a3');
      ctx.textAlign='center';
      ctx.fillStyle='#f2f7ff';
      ctx.font='950 58px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.fillText('?',fqX+62,badgeY+83);
      ctx.textAlign='left';

      ctx.fillStyle='#f2f6fc';
      ctx.font='900 24px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.fillText('DAS VIERTE',fqX+126,badgeY+51);
      ctx.fillText('FRAGEZEICHEN',fqX+126,badgeY+79);

      ctx.fillStyle='#a9bad0';
      ctx.font='650 12px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.fillText('Alle verborgenen Spuren',fqX+126,badgeY+107);
      ctx.fillText('gefunden',fqX+126,badgeY+126);
    } else {
      // Nur eine Auszeichnung: volle Breite, damit keinerlei leerer Platz auf eine zweite hindeutet.
      const agX=76,agY=1063,agW=928,agH=128;
      const agGradient=ctx.createLinearGradient(agX,agY,agX+agW,agY+agH);
      agGradient.addColorStop(0,'rgba(61,44,15,.98)');
      agGradient.addColorStop(.52,'rgba(35,28,16,.98)');
      agGradient.addColorStop(1,'rgba(17,16,13,.98)');
      roundedRect(ctx,agX,agY,agW,agH,27,agGradient,'#ad8434');

      roundedRect(ctx,agX+22,agY+20,90,88,22,'rgba(89,64,20,.92)','#c49a42');
      ctx.textAlign='center';
      ctx.fillStyle='#f2d57c';
      ctx.font='900 24px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.fillText('100%',agX+67,agY+73);
      ctx.textAlign='left';

      ctx.fillStyle='#f3d57d';
      ctx.font='900 36px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.fillText('ARCHIVGOLD',agX+145,agY+62);

      ctx.fillStyle='#aa9a73';
      ctx.font='650 16px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      ctx.fillText('Vollständiges Archiv',agX+145,agY+91);
    }
  }


  ctx.restore();}
  // Debug-Wasserzeichen.
  if(data.debugArchive){
    ctx.save();
    ctx.translate(540,height/2);
    ctx.rotate(-.22);
    ctx.globalAlpha=.9;
    roundedRect(ctx,-390,-55,780,110,26,'rgba(27,18,4,.94)','#f0c75d');
    ctx.fillStyle='#ffe6a0';
    ctx.font='900 52px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
    ctx.textAlign='center';
    ctx.fillText('DEBUG-VORSCHAU',0,2);
    ctx.font='800 20px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
    ctx.fillText('NICHT FREIGESCHALTET · NICHT GESPEICHERT',0,37);
    ctx.restore();
  }


  ctx.fillStyle=muted;ctx.font='600 17px '+font;draw('Die Fallkartei',76,height-43,17,600,muted,440);ctx.textAlign='right';draw('letsmagic.github.io/fallkartei',1004,height-43,17,600,muted,440);ctx.textAlign='left';
  return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Bild konnte nicht erzeugt werden.')),'image/png',.95));
}

function dataNameForShare(){const name=cleanProfileName(appState.user.settings.profileName);return name?`Hörprofil von ${name} – Die Fallkartei`:'';}
async function shareProfileImage() {
  try {
    const blob=await profileImageBlob(),filename=`fallkartei-hoerprofil-${new Date().toISOString().slice(0,10)}.png`;
    const file=typeof File==='function'?new File([blob],filename,{type:'image/png'}):null;
    if(file&&navigator.share){
      let supported=true;
      try { supported=typeof navigator.canShare!=='function'||navigator.canShare({files:[file]}); } catch { supported=false; }
      if(supported){
        try { await navigator.share({title:dataNameForShare()||'Mein Hörprofil – Die Fallkartei',text:appState.user.settings.profileName?`Das ist das Hörprofil von ${cleanProfileName(appState.user.settings.profileName)}.`:'So sieht mein persönliches Hörprofil für Die drei ??? aus.',files:[file]}); return; }
        catch(error){ if(error?.name==='AbortError') return; console.warn('Teilen-Menü nicht verfügbar, Bild wird heruntergeladen.',error); }
      }
    }
    downloadBlob(blob,filename);toast('Statistikbild wurde gespeichert.');
  } catch(error) { if(error?.name==='AbortError')return;console.error(error); toast('Statistikbild konnte nicht erzeugt werden.','error'); }
}
function profileFavoriteOptions(selectedNr='') {
  const selected=new Set((appState.user.settings.profileFavoriteNrs||[]).map(Number));
  const rank={super:4,plus:3,neutral:2,minus:1};
  const candidates=appState.catalog.filter((episode)=>statusOf(episode.nr).heard||selected.has(episode.nr)).sort((a,b)=>(rank[statusOf(b.nr).rating]||0)-(rank[statusOf(a.nr).rating]||0)||(a.rockyRanking??999)-(b.rockyRanking??999)||a.nr-b.nr);
  return '<option value="">Automatisch ergänzen</option>'+candidates.map((episode)=>{const rating=statusOf(episode.nr).rating,label=rating?`${symbols[rating]} `:'✓ ';return`<option value="${episode.nr}" ${Number(selectedNr)===episode.nr?'selected':''}>${label}${episode.nr}. ${esc(episode.titel)}</option>`;}).join('');
}
function updateProfileEditorPreview() {
  const name=cleanProfileName($('profileNameInput')?.value),initials=profileInitials(name),preview=$('profileInitialsPreview'); if(!preview)return; preview.textContent=initials||'?'; preview.classList.toggle('empty',!initials);
}
let favoriteEditorBaseline=null;
function openProfileEditor({returnTo='profile',firstOpen=false}={}) {
  profileEditorReturn=returnTo; const settings=appState.user.settings,favorites=settings.profileFavoriteNrs||[];favoriteEditorBaseline={slots:[...favorites],name:settings.profileName||'',epoch:userWriteEpoch()};
  $('profileEditorTitle').textContent=firstOpen?'Dein Profil einrichten':'Profil bearbeiten'; $('profileNameInput').value=settings.profileName||'';
  ['profileFavorite1','profileFavorite2','profileFavorite3'].forEach((id,index)=>{$(id).innerHTML=profileFavoriteOptions(favorites[index]||'');});
  for(const id of ['profileFavorite1','profileFavorite2','profileFavorite3']){const el=$(id);if(el.options.length===1){el.options[0].textContent='Markiere zuerst eine Folge als gehört';el.disabled=true;}else el.disabled=false;} $('profileEditorSkip').classList.toggle('hidden',!firstOpen); updateProfileEditorPreview(); openDialog('profileEditorDialog');
}
function profileIdentityHtml(data) {
  if(data.displayName)return`<section class="profile-identity"><div class="profile-avatar" aria-hidden="true">${esc(data.initials)}</div><div><span>Hörprofil von</span><strong>${esc(data.displayName)}</strong><small>Name und Favoriten bleiben lokal</small></div><button class="text-button" data-action="edit-profile">Bearbeiten</button></section>`;
  return `<button class="profile-personalize" data-action="edit-profile"><span class="profile-personalize-icon" aria-hidden="true">＋</span><span><strong>Profil personalisieren</strong><small>Optionaler Name, Initialen und eigene Top 3</small></span><b>›</b></button>`;
}
function profileFavoritesHtml(data) {
  if(!data.favorites.length)return`<section class="profile-favorites"><div class="profile-section-heading"><div><span class="eyebrow">Deine Top 3</span><h3>Noch keine Favoriten</h3></div><button class="text-button" data-action="edit-profile">Auswählen</button></div><p class="muted">Bewerte Folgen mit Plus oder Super oder wähle deine gehörten Lieblingsfolgen selbst aus.</p></section>`;
  const manual=new Set((appState.user.settings.profileFavoriteNrs||[]).map(Number));
  return `<section class="profile-favorites"><div class="profile-section-heading"><div><span class="eyebrow">Deine Top 3</span><h3>Lieblingsfolgen</h3></div><button class="text-button" data-action="edit-profile">Bearbeiten</button></div><div class="profile-favorite-list">${data.favorites.map((episode,index)=>`<button data-open-episode="${episode.nr}"><span class="fk-profile-favorite-thumb"><span>${index+1}</span>${coverImageMarkup(episode)}</span><div><strong>${esc(episode.titel)}</strong><small>${episodeTypeLabel(episode)} · ${manual.has(episode.nr)?'selbst gewählt':'automatisch ergänzt'}</small></div><b>›</b></button>`).join('')}</div></section>`;
}
function categoryProgressHtml() {
  return '<section class="insight-block fk-archive-progress"><h3>Sammlungsfortschritt</h3>'+collectionProgressData().map(p=>'<div class="fk-archive-progress-row"><span>'+esc(p.label)+'</span><strong>'+p.heard+' / '+p.total+' · '+p.percent+' %</strong><div class="progress-track"><span style="width:'+p.percent+'%"></span></div></div>').join('')+'<small class="muted">Der Gesamtfortschritt zählt Hauptreihe und Adventskalender; die übrigen Ausgaben werden separat erfasst.</small></section>';
}
function profileRatingDistribution(data){
  const total=data.ratings||0;
  if(!total)return '';
  return `<section class="insight-block fk-profile-ratings"><h3>Meine Bewertungen</h3><div class="fk-profile-rating-bar" role="img" aria-label="${esc(['minus','neutral','plus','super'].map(k=>RATING_LABELS[k]+': '+data.ratingCounts[k]).join(', '))}">${['minus','neutral','plus','super'].map(k=>`<span class="fk-profile-rating-${k}" style="width:${100*data.ratingCounts[k]/total}%"></span>`).join('')}</div><div class="fk-profile-rating-legend">${['minus','neutral','plus','super'].map(k=>`<span><i class="fk-profile-rating-${k}"></i>${esc(RATING_LABELS[k])} <b>${data.ratingCounts[k]}</b></span>`).join('')}</div></section>`;
}
function profileTasteSummary(data){
  const ins=data.insights;
  const items=[['Lieblingsthemen',ins.tags.slice(0,3).map(x=>x.label).join(' · ')],['Lieblingsautor',ins.authors[0]?.label],['Bevorzugte Figur',ins.characters[0]?.label]].filter(([,v])=>v);
  if(!items.length)return '';
  return `<section class="insight-block fk-profile-taste"><h3>Mein Geschmack</h3><div class="fk-profile-taste-grid">${items.map(([label,value])=>`<div><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`).join('')}</div></section>`;
}
function tasteDetailsHtml(insights){
  const rows=insights.categories.slice(0,8);
  if(!rows.length&&!insights.pairs.length)return '';
  return `<details class="fk-detail-disclosure fk-taste-profile"><summary><span>Dein Geschmacksprofil</span><small></small><b aria-hidden="true"></b></summary><div class="fk-disclosure-content">${rows.length?`<h4>Hörspielarten</h4>${rows.map(x=>`<div class="fk-taste-row"><span>${esc(x.label)}</span><strong>${Math.round(50+45*x.score)}/100</strong><small>${x.count} Bewertungen</small><div class="progress-track"><span style="width:${Math.round(50+45*x.score)}%"></span></div></div>`).join('')}`:' '}${insights.pairs.length?`<h4>Bevorzugte Themenkombinationen</h4><div class="chips">${insights.pairs.map(x=>`<span>${esc(x.label)}</span>`).join('')}</div>`:' '}<p class="muted">Aus Bewertungen berechnet; wenige Bewertungen werden vorsichtig gewichtet.</p></div></details>`;
}
let selectedAnnualYear=null;
const annualMonthLabels=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
function annualDurationLabel(stats){
  if(!stats.minutes)return stats.unknownDuration?'Unbekannt':'0 Min.';
  return (stats.unknownDuration?'Mind. ':'')+formatDuration(stats.minutes);
}
function annualDataNote(stats){
  return 'Aus gespeicherten Hörterminen; Laufzeit entspricht der Katalogdauer, nicht gemessener Wiedergabe.'+(stats.unknownDuration?' Bei '+stats.unknownDuration+' Hörvorgängen fehlt die Laufzeit.':'');
}
function annualYears(){
  const now=new Date().getFullYear(),years=new Set([now]);
  for(const entry of appState.user.history||[]){const d=new Date(entry.at),year=d.getFullYear();if(Number.isInteger(year)&&year>=1900&&year<=9999)years.add(year);}
  return [...years].sort((a,b)=>b-a);
}
function renderAnnual(year=selectedAnnualYear??new Date().getFullYear()){
  const years=annualYears();selectedAnnualYear=years.includes(Number(year))?Number(year):years[0];
  const select=$('annualYear');
  select.innerHTML=years.map(y=>'<option value="'+y+'">'+y+'</option>').join('');
  select.value=String(selectedAnnualYear);
  const stats=annualListeningStats(appState.user,appState.catalog,selectedAnnualYear),max=Math.max(1,...stats.months);
  $('annualContent').innerHTML=stats.listens?
    '<section class="fk-annual-hero"><span class="eyebrow">Mein Hörjahr</span><strong>'+stats.year+'</strong><span>'+stats.listens+' erfasste Hörvorgänge</span></section>'+
    '<div class="profile-stats fk-annual-stats"><div class="profile-stat"><strong>'+stats.distinct+'</strong><span>verschiedene Folgen</span></div><div class="profile-stat"><strong>'+stats.activeDays+'</strong><span>Hörtage</span></div><div class="profile-stat"><strong>'+esc(annualDurationLabel(stats))+'</strong><span>Kataloglaufzeit</span></div></div>'+
    '<section class="insight-block fk-annual-months"><h3>Dein Hörjahr im Verlauf</h3><div class="fk-month-chart">'+stats.months.map((n,i)=>'<div aria-label="'+annualMonthLabels[i]+': '+n+' Hörvorgänge"><span>'+n+'</span><i style="--month-height:'+Math.round(n/max*100)+'%"></i><small>'+annualMonthLabels[i]+'</small></div>').join('')+'</div></section>'+
    '<section class="insight-block"><h3>Am häufigsten gehört</h3><div class="mini-list">'+stats.top.map(item=>'<div class="fk-annual-top"><span><strong>'+esc(item.title)+'</strong><small>Folge '+item.nr+'</small></span><b>'+item.count+'×</b></div>').join('')+'</div></section>'+
    '<p class="muted fk-annual-note">'+esc(annualDataNote(stats))+'</p><button class="button primary full" data-action="share-annual">Jahresrückblick als Bild teilen</button>':
    '<div class="info-card">Für '+stats.year+' sind noch keine Hörtermine gespeichert.</div>';
}
function openAnnual(){renderAnnual();openDialog('annualDialog');}
async function annualImageBlob(stats){
  const canvas=document.createElement('canvas'),scale=2,width=1080,height=1370;
  canvas.width=width*scale;canvas.height=height*scale;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas nicht verfügbar');
  ctx.scale(scale,scale);
  const bg=ctx.createLinearGradient(0,0,width,height);bg.addColorStop(0,'#1b2c46');bg.addColorStop(1,'#0b111c');ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
  const font='-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
  const draw=(s,x,y,size,weight=650,color='#eef3fc',max=920)=>{ctx.font=weight+' '+size+'px '+font;ctx.fillStyle=color;let text=String(s);if(ctx.measureText(text).width>max){while(text.length>1&&ctx.measureText(text+'…').width>max)text=text.slice(0,-1);text=text.trimEnd()+'…';}ctx.fillText(text,x,y);};
  roundedRect(ctx,28,28,width-56,height-56,32,'rgba(0,0,0,0)','#425878');
  draw('DIE FALLKARTEI',72,100,24,800,'#a9bfdc');
  draw('Mein Hörjahr '+stats.year,72,177,62,850);
  draw(stats.listens+' Hörvorgänge',72,241,40,800,'#a9d2ff');
  const tiles=[[stats.distinct,'Verschiedene Folgen'],[stats.activeDays,'Hörtage'],[annualDurationLabel(stats),'Kataloglaufzeit']];
  tiles.forEach(([value,label],i)=>{const x=72+i*318;roundedRect(ctx,x,286,300,120,20,'#1d2b40','#3c506f');draw(value,x+16,340,31,800,'#eef3fc',268);draw(label,x+16,380,19,600,'#b3c2d8',268);});
  draw('HÖRVERLAUF',72,474,23,800,'#a9bfdc');
  const max=Math.max(1,...stats.months);
  stats.months.forEach((n,i)=>{const x=76+i*78,bottom=724,h=n?Math.max(3,Math.round(n/max*180)):0;roundedRect(ctx,x,bottom-180,58,180,9,'#26344a');if(h)roundedRect(ctx,x,bottom-h,58,h,Math.min(9,h/2),'#6ea7ef');ctx.textAlign='center';draw(n,x+29,bottom-h-12,20,700);draw(annualMonthLabels[i],x+29,754,18,650,'#b3c2d8');ctx.textAlign='left';});
  draw('AM HÄUFIGSTEN GEHÖRT',72,832,23,800,'#a9bfdc');
  stats.top.forEach((item,i)=>{const y=854+i*68;roundedRect(ctx,72,y,936,56,12,'#1d2b40');draw(item.title,92,y+36,23,700,'#eef3fc',770);ctx.textAlign='right';draw(item.count+'×',984,y+36,23,800,'#a9d2ff');ctx.textAlign='left';});
  ctx.font='500 20px '+font;ctx.fillStyle='#b3c2d8';drawWrappedText(ctx,annualDataNote(stats),72,1234,936,26,3);
  draw('Persönliche Statistik · lokal erfasst',72,1310,19,600,'#8ca2bd');
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Bild konnte nicht erstellt werden')),'image/png'));
}
async function shareAnnualImage(){
  const stats=annualListeningStats(appState.user,appState.catalog,selectedAnnualYear??new Date().getFullYear());
  if(!stats.listens)return;
  try{
    const blob=await annualImageBlob(stats),filename='fallkartei-hoerjahr-'+stats.year+'.png';
    const file=typeof File==='function'?new File([blob],filename,{type:'image/png'}):null;
    if(file&&navigator.share){
      try{if(typeof navigator.canShare!=='function'||navigator.canShare({files:[file]})){await navigator.share({title:'Mein Hörjahr '+stats.year,files:[file]});return;}}
      catch(error){if(error?.name==='AbortError')return;}
    }
    downloadBlob(blob,filename);toast('Jahresrückblick wurde gespeichert.');
  }catch(error){console.error(error);toast('Jahresrückblick konnte nicht exportiert werden.','error');}
}
function renderProfile() {
  const data=profileSnapshot(),{profile,insights,heard,hours,ratings}=data;
  $('profileContent').innerHTML=`${profileIdentityHtml(data)}<div class="profile-stats"><div class="profile-stat"><strong>${heard}</strong><span>Hauptreihe + Advent</span></div><div class="profile-stat"><strong>${ratings}</strong><span>bewertet</span></div><div class="profile-stat"><strong>${hours}</strong><span>Hörstunden</span></div></div>${archiveBadgeHtml(data)}${categoryProgressHtml()}${fourthQuestionMarkBannerHtml(data)}${archiveShareStyleHtml(data)}<p class="profile-summary">${esc(profileSummary(insights,profile.ratingCount))}</p><p class="profile-confidence">Profilstärke: <strong>${profile.ratingCount>=40?'Hoch':profile.ratingCount>=15?'Mittel':profile.ratingCount>=2?'Im Aufbau':'Noch allgemein'}</strong> · ${profile.ratingCount} bewertet${profile.ratingCount===1?'e Geschichte':'e Geschichten'}</p><button class="profile-share-button ${data.archiveShareStyle==='gold'?'archive-gold':''}" data-action="share-profile"><span class="share-button-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 16V3m0 0L7.5 7.5M12 3l4.5 4.5"/><path d="M5 12.5v6A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5v-6"/></svg></span><span><strong>Statistik als Bild teilen</strong><small>Als Bild speichern oder teilen</small></span><b>›</b></button><button class="profile-share-button fk-annual-entry" data-action="open-annual"><span class="share-button-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5v3m4-5v5m4-2v2"/></svg></span><span><strong>Jahresrückblick</strong><small>Dein Hörjahr in Zahlen</small></span><b>›</b></button>${profileTasteSummary(data)}${profileRatingDistribution(data)}${profileFavoritesHtml(data)}${data.mostListened?`<section class="insight-block"><h3>Meistgehört</h3><div class="profile-favorite-list"><button data-open-episode="${data.mostListened.episode.nr}"><span class="fk-profile-favorite-thumb"><span>✦</span>${coverImageMarkup(data.mostListened.episode)}</span><div><strong>${esc(data.mostListened.episode.titel)}</strong><small>${episodeTypeLabel(data.mostListened.episode)} · ${data.mostListened.count} Hörvorgänge</small></div><b>›</b></button></div></section>`:''}${tasteDetailsHtml(insights)}${insights.negativeTags.length||insights.negativeAuthors.length?`<div class="insight-block"><h3>Passt eher nicht</h3><div class="chips">${[...insights.negativeTags,...insights.negativeAuthors].slice(0,6).map((item)=>`<span>${esc(item.label)}</span>`).join('')}</div></div>`:''}<div class="profile-actions"><div class="button-row"><button class="button primary" data-action="open-quick-rate">Schnell bewerten</button><button class="button secondary" data-action="open-my-ratings">Meine Bewertungen</button></div></div>`; openDialog('profileDialog');
}
function openProfileEntry() { if(!appState.user.settings.profileSetupSeen){openProfileEditor({returnTo:'profile',firstOpen:true});return;} renderProfile(); }
function detailNeighbors(nr) { const current=getEpisode(nr);const available=appState.catalog.filter(e=>current&&episodeGroup(e)===episodeGroup(current)); const index=available.findIndex((episode)=>episode.nr===Number(nr)); return {prev:available[index-1],next:available[index+1]}; }
function detailDisclosure(key,label,count,content,opened){
  if(!content)return '';
  return `<details class="fk-detail-disclosure" data-detail-disclosure="${key}"${opened.has(key)?' open':''}><summary><span>${esc(label)}</span><small>${count}</small><b aria-hidden="true"></b></summary><div class="fk-disclosure-content">${content}</div></details>`;
}
function episodeKnowledgeHtml(episode,opened){
  const facts=[['Autor',episode.author],['Hörspielskript',episode.scriptAuthor],[availableEpisode(episode)?'Veröffentlicht':'Erscheint am',episode.releaseDate?formatDate(episode.releaseDate):''],['Rocky-Beach',Number.isFinite(episode.rockyRanking)?episode.rockyRanking.toFixed(2)+(Number.isFinite(episode.rockyRank)&&episode.rockyRank>0?' · Rang '+episode.rockyRank:''):'']];
  const factHtml=facts.filter(([,v])=>v).map(([k,v])=>`<div class="fact"><span>${esc(k)}</span><strong>${esc(v)}</strong>${k==='Rocky-Beach'&&Number.isFinite(episode.rockyVotes)&&episode.rockyVotes>=0?`<small>${episode.rockyVotes} Stimmen</small>`:''}</div>`).join('');
  const cast=episode.speakers||[],featured=episode.featuredCharacters||[],roles=new Set(cast.map(r=>normalizeText(r.role))),figures=[...new Set(episode.characters||[])].filter(n=>!roles.has(normalizeText(n))&&!featured.some(f=>normalizeText(f)===normalizeText(n)));
  const chips=names=>names.length?`<div class="chips">${names.map(name=>`<span>${esc(name)}</span>`).join('')}</div>`:'';
  const characterHtml=(featured.length?`<h4>Prägende Figuren</h4>${chips(featured)}`:'')+chips(figures);
  const disclosures=detailDisclosure('cast','Sprecherbesetzung',cast.length,cast.length?`<div class="fk-speakers">${cast.map(r=>`<div><span>${esc(r.role)}</span><strong>${esc(r.name)}</strong></div>`).join('')}</div>`:'',opened)+detailDisclosure('characters','Figuren',featured.length+figures.length,characterHtml,opened)+detailDisclosure('chapters','Kapitel',episode.chapters.length,episode.chapters.length?`<ol>${episode.chapters.map(chapter=>`<li>${esc(chapter)}</li>`).join('')}</ol>`:'',opened)+sourceDisclosureHtml(episode,opened);
  return factHtml||disclosures?`<section class="detail-section detail-section-secondary"><h3>Folgenwissen</h3>${factHtml?`<div class="facts-grid">${factHtml}</div>`:''}${disclosures}</section>`:'';
}
function archiveFactsHtml(episode){
  const fields=[['Verfügbarkeit',AVAILABILITY_LABELS[episodeAvailability(episode)]],['Sprache',episode.language],['Verlag / Label',episode.publisher],['Medium',episode.medium],['Produktion',episode.production],['Sprecher der Lesung',episode.narrator],['Jahr',episode.year],['Laufzeit',episode.durationMin?formatDuration(episode.durationMin):'']];
  const info=episodeGroup(episode)==='archive'||episodeAvailability(episode)!=='streaming';
  return info?`<section class="detail-section"><h3>${episodeGroup(episode)==='archive'?'Zur Ausgabe':'Verfügbarkeit'}</h3>${episodeAvailability(episode)==='announced'&&episode.formatNote?`<p class="muted fk-format-note">${esc(episode.formatNote)}</p>`:''}<div class="facts-grid">${fields.filter(([,v])=>v).map(([k,v])=>`<div class="fact"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('')}</div></section>`:'';
}
function otherStoryKnown(episode){
  return !statusOf(episode.nr).heard&&appState.catalog.some(e=>e.nr!==episode.nr&&storyKey(e)===storyKey(episode)&&(statusOf(e.nr).heard||statusOf(e.nr).rating));
}
function relatedEditionHtml(episode){
  const key=storyKey(episode);
  const items=appState.catalog.filter(e=>e.nr!==episode.nr&&storyKey(e)===key).sort((a,b)=>(a.collection==='main'?0:episodeGroup(a)==='archive'?2:1)-(b.collection==='main'?0:episodeGroup(b)==='archive'?2:1)||a.nr-b.nr);
  const main=episode.collection==='main'?episode.nr:episode.relatedMainNr;
  const adaptations=main?appState.catalog.filter(e=>e.nr!==episode.nr&&storyKey(e)!==key&&(e.nr===main||e.relatedMainNr===main)): [];
  const renderRow=e=>{
    const st=statusOf(e.nr),meta=[episodeTypeLabel(e),e.year,e.durationMin?formatDuration(e.durationMin):null,AVAILABILITY_LABELS[episodeAvailability(e)]].filter(Boolean).join(' · ');
    const state=[st.heard?'✓ Gehört':'Noch nicht gehört',st.rating?symbols[st.rating]+' '+RATING_LABELS[st.rating]:null].filter(Boolean).join(' · ');
    return `<button type="button" class="fk-edition-row" data-open-episode="${e.nr}"><span class="fk-edition-thumb" aria-hidden="true"><span>✦</span>${coverImageMarkup(e)}</span><span class="fk-edition-copy"><strong>${esc(e.titel)}</strong><small>${esc(meta)}</small><small class="${st.heard?'fk-edition-heard':''}">${esc(state)}</small></span><span aria-hidden="true">›</span></button>`;
  };
  return (items.length?`<section class="detail-section"><h3>Andere Fassungen</h3><div class="fk-edition-links">${items.map(renderRow).join('')}</div></section>`:'')+(adaptations.length?`<section class="detail-section"><h3>Verwandte Adaptionen</h3><p class="detail-section-caption">Eigenständige Fassungen mit abweichender Handlung möglich.</p><div class="fk-edition-links">${adaptations.map(renderRow).join('')}</div></section>`:'');
}
function sourceDisclosureHtml(episode,opened){
  const safe=value=>{try{const u=new URL(value);return u.protocol==='https:'||u.protocol==='http:'?u:null;}catch{return null;}};
  const source=safe(episode.descriptionSource),metadata=safe(episode.metadataSource),product=safe(episode.coverSourceUrl);
  const original=appState.catalog.find(e=>String(e.nr)===storyKey(episode)&&e.nr!==episode.nr);
  const originalPage=safe(original?.coverSourceUrl);
  const links=new Map();
  const add=(url,label)=>{if(url&&!links.has(url.href))links.set(url.href,label);};
  if(product&&/(^|\.)dreifragezeichen\.de$/.test(product.hostname)&&!product.pathname.endsWith('.json'))add(product,'Produktseite dieser Ausgabe');
  if(originalPage&&/(^|\.)dreifragezeichen\.de$/.test(originalPage.hostname))add(originalPage,'Produktseite der Originalfolge');
  const label=u=>u?.pathname.endsWith('.json')?'Technische Metadaten (JSON)':'Inhaltsreferenz';
  add(source,label(source));add(metadata,metadata?.pathname.endsWith('.json')?'Technische Metadaten dieser Ausgabe (JSON)':'Metadatenquelle');
  const content=(episode.descriptionBasis?`<p class="muted">${esc(episode.descriptionBasis)}</p>`:'')+[...links].map(([href,name])=>`<p><a class="muted fk-description-source" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a></p>`).join('');
  return detailDisclosure('sources','Quellen & Inhaltsangabe',links.size,content,opened);
}
function streamingSectionHtml(episode) {
  const options=streamingOptions(episode),preferred=preferredStreaming(episode);
  if(!options.length){
    const status=episodeAvailability(episode),note={announced:'Noch nicht veröffentlicht.',historical:'Historische Ausgabe – kein bestätigtes aktuelles Streamingangebot.',physical:'Als physischer Tonträger dokumentiert.',event:'Als Veranstaltung verfügbar; kein bestätigtes separates Streamingangebot.',streaming:'Streamingveröffentlichung dokumentiert; ein direkter Anbieterlink fehlt noch.',unknown:'Aktuelle Audioverfügbarkeit noch nicht bestätigt.'}[status];
    const external=(url,label)=>/^https?:\/\//i.test(url||'')?`<a class="button secondary full" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
    return `<p class="muted">${esc(note)}</p><div class="fk-source-links">${external(episode.providerHub,status==='event'?'Veranstaltungsinfos':'Offizielle Anbieterauswahl')}${status==='streaming'?external(episode.searchProviderUrl,episode.searchProviderLabel||'Beim Anbieter suchen'):''}${external(episode.metadataSource,'Quelle / Ausgabe ansehen')}</div>`;
  }
  const others=appState.user.settings.preferredServiceOnly?[]:options.filter((entry)=>entry.id!==preferred?.id);
  return `<div class="streaming-primary">${preferred?`<a class="button primary full" href="${esc(preferred.url)}" target="_blank" rel="noopener">▶ Bei ${esc(preferred.label)} anhören</a>`:''}</div>${others.length?`<details class="provider-details"><summary><span>Weitere Anbieter</span><small>${others.length} verfügbar</small><b>＋</b></summary><div class="provider-grid">${others.map((entry)=>`<a href="${esc(entry.url)}" target="_blank" rel="noopener"><strong>${esc(entry.label)}</strong><span>Öffnen</span></a>`).join('')}</div></details>`:''}`;
}
function setupListenHistoryInteractions() {
  const rows=$$('.listen-history-item',$('episodeDialogBody'));
  const closeRow=(row)=>{
    row.classList.remove('is-open','is-dragging');
    row.style.removeProperty('--listen-swipe-offset');
  };
  const closeOthers=(active)=>rows.forEach((row)=>{if(row!==active)closeRow(row);});

  rows.forEach((row)=>{
    if(row.dataset.listenSwipeReady==='true') return;
    row.dataset.listenSwipeReady='true';
    const content=row.querySelector('.listen-history-content');
    if(!content) return;

    let mode=null,id=null,startX=0,startY=0,startOffset=0,currentOffset=0,horizontal=false,suppressClickUntil=0;

    const begin=(type,pointerId,x,y)=>{
      mode=type; id=pointerId; startX=x; startY=y;
      startOffset=row.classList.contains('is-open')?68:0;
      currentOffset=startOffset; horizontal=false;
      closeOthers(row);
      row.classList.add('is-dragging');
    };
    const move=(x,y,event)=>{
      if(mode===null) return;
      const dx=startX-x,dy=startY-y;
      if(!horizontal) {
        if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>8) {
          closeRow(row); mode=null; return;
        }
        if(Math.abs(dx)>8) horizontal=true;
      }
      if(!horizontal) return;
      currentOffset=Math.max(0,Math.min(68,startOffset+dx));
      row.style.setProperty('--listen-swipe-offset',`${currentOffset}px`);
      event?.preventDefault?.();
    };
    const finish=()=>{
      if(mode===null) return;
      const open=currentOffset>=34;if(horizontal)suppressClickUntil=Date.now()+500;
      mode=null; id=null;
      row.classList.remove('is-dragging');
      row.classList.toggle('is-open',open);
      row.style.removeProperty('--listen-swipe-offset');
    };

    content.addEventListener('click',()=>{
      if(Date.now()<suppressClickUntil)return;
      row.classList.toggle('is-open');
    });

    content.addEventListener('pointerdown',(event)=>{
      if(event.pointerType==='touch'||(event.pointerType==='mouse'&&event.button!==0)) return;
      begin('pointer',event.pointerId,event.clientX,event.clientY);
      content.setPointerCapture?.(event.pointerId);
    });
    content.addEventListener('pointermove',(event)=>{
      if(mode!=='pointer'||id!==event.pointerId) return;
      move(event.clientX,event.clientY,event);
    });
    content.addEventListener('pointerup',(event)=>{
      if(mode==='pointer'&&id===event.pointerId) finish();
    });
    content.addEventListener('pointercancel',()=>{
      if(mode==='pointer') {mode=null;closeRow(row);}
    });

    content.addEventListener('touchstart',(event)=>{
      if(event.touches.length!==1) return;
      const touch=event.touches[0];
      begin('touch',touch.identifier,touch.clientX,touch.clientY);
    },{passive:true});
    content.addEventListener('touchmove',(event)=>{
      if(mode!=='touch') return;
      const touch=Array.from(event.touches).find((item)=>item.identifier===id);
      if(touch) move(touch.clientX,touch.clientY,event);
    },{passive:false});
    content.addEventListener('touchend',(event)=>{
      if(mode!=='touch') return;
      const touch=Array.from(event.changedTouches).find((item)=>item.identifier===id);
      if(touch) {
        currentOffset=Math.max(0,Math.min(68,startOffset+(startX-touch.clientX)));
      }
      finish();
    },{passive:true});
    content.addEventListener('touchcancel',()=>{
      if(mode==='touch') {mode=null;closeRow(row);}
    },{passive:true});
  });
}
function noteConflictHtml(nr){
  const options=appState.user.settings.noteConflicts?.[nr]||[];
  if(options.length<2)return '';
  const revision=esc(noteConflictRevision(nr));
  return '<section class="note-conflict" aria-label="Konkurrierende Notizfassungen" data-conflict-revision="'+revision+'"><strong>Mehrere Notizfassungen vorhanden</strong><p>Für diese Notiz liegen unterschiedliche Texte vor. Alle '+options.length+' Fassungen bleiben erhalten, bis du dich entscheidest.</p>'+options.map((text,index)=>'<div><p>'+esc(text||'(Leere Notiz)')+'</p><button class="button secondary" data-action="resolve-note-conflict" data-nr="'+Number(nr)+'" data-conflict-index="'+index+'" data-conflict-note="'+esc(JSON.stringify(text))+'" '+actionEpoch()+'>Fassung '+(index+1)+' übernehmen</button></div>').join('')+'</section>';
}
function renderEpisodeDetail(nr,{preserveScroll=false,fromHistory=false}={}) {
  const episode=getEpisode(nr);
  if (!episode) return;

  const dialog=$('episodeDialog');
  const detailBody=$('episodeDialogBody');
  const sameOpenEpisode=Boolean(
    dialog?.open
    && Number(appState.detailNr)===Number(episode.nr)
  );
  const previousScroll=preserveScroll&&sameOpenEpisode
    ?detailBody?.scrollTop||0
    :0;

  const opened=new Set(sameOpenEpisode?[...detailBody.querySelectorAll('[data-detail-disclosure][open]')].map(el=>el.dataset.detailDisclosure):[]);
  if(!fromHistory){
    const hash='#episode-'+episode.nr;
    if(!dialog?.open&&!episodeFromHash())history.pushState({fkDetail:true,returnPage:appState.page},'',hash);
    else if(location.hash!==hash)history.replaceState(history.state,'',hash);
  }
  appState.detailNr=episode.nr;
  if(episode.releasePreview){
    $('episodeDialogTitle').innerHTML='<span class="eyebrow">Vorschau</span><h2 id="episodeHeading">Angekündigt</h2>';
    $('episodeDialogBody').innerHTML=announcementCard(episode);
    $('episodeStickyActions').innerHTML='';$('episodeStickyActions').classList.add('hidden');
    if(!sameOpenEpisode)openDialog('episodeDialog');
    return;
  }
  $('episodeStickyActions').classList.remove('hidden');
  const status=statusOf(episode.nr),pinned=appState.user.pinned.includes(episode.nr),queued=appState.user.settings.queue.includes(episode.nr),similar=similarEpisodes(episode),relationsHtml=relationSectionHtml(episode),listens=appState.user.history.filter((item)=>item.nr===episode.nr).sort((a,b)=>new Date(a.at)-new Date(b.at)),preferred=preferredStreaming(episode),neighbors=detailNeighbors(episode.nr);
  detailHearingView=hearingView(episode.nr);
  $('episodeDialogTitle').innerHTML=`<span class="eyebrow">${episodeTypeLabel(episode)}</span><h2 id="episodeHeading">Folgendetails</h2>`;
  $('episodeDialogBody').innerHTML=`${detailCoverMarkup(episode)}<section class="detail-hero">${otherStoryKnown(episode)?'<p class="muted fk-known-story">Geschichte bereits bekannt · diese Fassung noch nicht gehört.</p>':''}${displayEpisodeDescription(episode)?`<p>${esc(displayEpisodeDescription(episode))}</p>`:''}${episode.formatNote&&episodeAvailability(episode)!=='announced'?`<p class="muted fk-format-note">${esc(episode.formatNote)}</p>`:''}${tagChipsHtml(episode)?`<div class="episode-tags">${tagChipsHtml(episode)}</div>`:''}</section><section class="detail-section detail-section-primary status-section"><h3>Dein Status</h3>${ratingButtons(episode.nr,status.rating)}<div class="detail-action-grid"><button ${episodeAvailability(episode)==='announced'?'disabled aria-label="Noch nicht veröffentlicht"':''} data-action="heard" data-nr="${episode.nr}" class="button secondary ${status.heard?'active':''}">${status.heard?'✓ Gehört':'Als gehört markieren'}</button><button data-action="queue" data-nr="${episode.nr}" data-member="${queued}" ${actionEpoch()} class="button secondary ${queued?'active':''}">${queued?'✓ Als Nächstes':'＋ Als Nächstes'}</button><button data-action="pin" data-nr="${episode.nr}" data-member="${pinned}" ${actionEpoch()} class="button secondary pin-action ${pinned?'active':''}">${pinIcon(pinned)}<span>${pinned?'Angeheftet':'Anheften'}</span></button></div></section><div class="episode-link-action"><button data-action="share-episode-link" data-nr="${episode.nr}" class="text-button" aria-label="Direktlink zu ${esc(episode.titel)} teilen">↗ Folgenlink teilen</button></div>${episodeAvailability(episode)==='announced'&&!streamingOptions(episode).length?'':`<section class="detail-section detail-section-primary streaming-section"><h3>Hören & Verfügbarkeit</h3>${streamingSectionHtml(episode)}</section>`}${archiveFactsHtml(episode)}${relatedEditionHtml(episode)}${episodeKnowledgeHtml(episode,opened)}<section class="detail-section detail-section-secondary"><h3>Hörverlauf</h3>${listenTotals(appState.user,episode.nr).undated?`<p class="muted">${listenTotals(appState.user,episode.nr).undated} Hörvorgänge ohne gespeichertes Datum.</p>`:''}${listens.length?`<div class="listen-history">${listens.slice(-20).map((item,index)=>`<div class="listen-history-item" data-listen-row="${esc(item.id)}"><button class="listen-history-delete" data-action="delete-listen" data-listen-id="${esc(item.id)}" data-nr="${episode.nr}" aria-label="${Math.max(0,listens.length-20)+index+1}. Hörvorgang löschen">×</button><div class="listen-history-content"><span>${Math.max(0,listens.length-20)+index+1}. Hören</span><strong>${formatDate(item.at)}</strong></div></div>`).join('')}</div><small class="listen-history-hint">Zum Löschen einen Eintrag nach links wischen.</small>`:'<p class="muted">Noch kein Hörvorgang erfasst.</p>'}<button ${episodeAvailability(episode)==='announced'?'disabled':''} data-action="add-listen" data-nr="${episode.nr}" ${actionEpoch()} class="text-button">Weiteren Hörvorgang hinzufügen</button></section><section class="detail-section detail-section-secondary"><h3>Persönliche Notiz</h3><textarea id="episodeNote" ${actionEpoch()} rows="6" placeholder="Was möchtest du dir merken?">${esc(status.note||'')}</textarea><small id="noteSaveState" class="muted" role="status"></small><div id="noteConflictArea">${noteConflictHtml(episode.nr)}</div></section><section class="detail-section detail-section-secondary"><h3>Zu Playlists hinzufügen</h3><div class="playlist-check-list">${appState.user.playlists.length?appState.user.playlists.map((playlist)=>`<label><input type="checkbox" data-playlist-check="${esc(playlist.id)}" data-nr="${episode.nr}" ${actionEpoch()} ${playlist.episodeNrs.includes(episode.nr)?'checked':''}><span>${esc(playlist.name)}</span></label>`).join(''):'<p class="muted">Noch keine eigene Playlist vorhanden.</p>'}<button data-action="new-playlist-with" data-nr="${episode.nr}" class="text-button">＋ Neue Playlist mit dieser Folge</button></div></section>${relationsHtml}${similar.length?`<section class="detail-section detail-section-secondary"><h3>Ähnliche Folgen</h3><p class="detail-section-caption">Nach Inhalt, Geschmack und Metadaten – nicht zwingend Teil desselben Handlungsstrangs.</p><div class="mini-list">${similar.map((entry)=>miniRow(entry.episode)).join('')}</div></section>`:''}<div class="detail-nav"><button class="button secondary" data-action="detail-prev" ${neighbors.prev?'':'disabled'}>← Vorherige</button><button class="button secondary" data-action="detail-next" ${neighbors.next?'':'disabled'}>Nächste →</button></div>`;
  $('episodeStickyActions').innerHTML=`${preferred?`<a href="${esc(preferred.url)}" target="_blank" rel="noopener" class="button primary">▶ Anhören</a>`:''}<button ${episodeAvailability(episode)==='announced'?'disabled aria-label="Noch nicht veröffentlicht"':''} data-action="heard" data-nr="${episode.nr}" class="button sticky-tertiary">${status.heard?'✓ Gehört':'Gehört'}</button><button ${episodeAvailability(episode)==='announced'?'disabled':''} data-action="rate-focus" class="button secondary sticky-secondary">Bewerten</button>`;
  detailBody.querySelectorAll('.detail-cover-art img').forEach(image=>{if(image.complete&&image.naturalWidth)updateDetailGlow(image);});
  setupListenHistoryInteractions();

  const renderedBody=$('episodeDialogBody');
  if(renderedBody) {
    // Bei Statusänderungen innerhalb derselben Folge bleibt exakt die Stelle
    // erhalten. Eine neu geöffnete/andere Folge beginnt weiterhin oben.
    renderedBody.scrollTop=previousScroll;
  }

  // Ein bereits offenes Folgendetail muss für ein internes Re-Render nicht
  // erneut fokussiert/geöffnet werden. Das verhindert zusätzliche WebKit-
  // Scrollkorrekturen und hält die Ansicht visuell vollständig still.
  if(!sameOpenEpisode) openDialog('episodeDialog');
}


function quickRateCandidates() {
  const rated=new Set(Object.entries(appState.user.episodes).filter(([,status])=>status.rating).map(([nr])=>Number(nr)));
  const heardUnrated=appState.catalog.filter((episode)=>availableEpisode(episode)&&statusOf(episode.nr).heard&&!rated.has(episode.nr)); const popular=appState.catalog.filter((episode)=>!rated.has(episode.nr)&&availableEpisode(episode)).sort((a,b)=>(a.rockyRanking??999)-(b.rockyRanking??999));
  return [...new Map([...heardUnrated,...popular].map((episode)=>[episode.nr,episode])).values()];
}
function openQuickRate() { appState.quickRateQueue=quickRateCandidates().slice(0,12); appState.quickRateIndex=0; appState.quickRateHistory=[]; renderQuickRate(); openDialog('quickRateDialog'); }
function captureQuickRateStep(episode,change=null){
  appState.quickRateHistory.push({nr:episode.nr,index:appState.quickRateIndex,change});
}
async function restoreQuickRateStep(){
  const step=appState.quickRateHistory.at(-1);if(!step)return;
  try{
    if(step.change)await undoUserChange(step.change.after,step.change.before,{epoch:step.change.epoch});
    appState.quickRateHistory.pop();appState.quickRateIndex=step.index;
    renderQuickRate();renderHome();renderRanking();toast('Letzte Auswahl zurückgenommen.');
  }catch(error){await syncUser().catch(console.error);toast(error.message||'Rückgängig fehlgeschlagen.','warning');}
}
function renderQuickRate() {
  const total=appState.quickRateQueue.length,episode=appState.quickRateQueue[appState.quickRateIndex],count=profileRatingCount(),canGoBack=appState.quickRateHistory.length>0;
  if (!total) {
    $('quickRateContent').innerHTML=`<div class="quick-rate-card"><div class="tutorial-visual">✓</div><h3>Keine offenen Folgen</h3><p class="muted">Alle derzeit verfügbaren Folgen sind bereits bewertet.</p><button class="button primary full" data-close-dialog="quickRateDialog">Fertig</button></div>`;
    return;
  }
  if (!episode) {
    $('quickRateContent').innerHTML=`<div class="quick-rate-progress-copy"><span>${total} von ${total} durchgesehen</span><strong>100 %</strong></div><div class="quick-rate-progress" role="progressbar" aria-label="Fortschritt der Schnellbewertung" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${total}"><span style="width:100%"></span></div><div class="quick-rate-card"><div class="tutorial-visual">✓</div><h3>Runde abgeschlossen</h3><p class="muted">Du hast ${total} Folge${total===1?'':'n'} in dieser Schnellbewertung durchgesehen.</p>${canGoBack?'<button class="button secondary full" data-quick-action="back">← Letzte Auswahl ändern</button>':''}<button class="button primary full" data-close-dialog="quickRateDialog">Fertig</button></div>`;
    return;
  }
  const position=appState.quickRateIndex+1,progress=Math.min(100,position/total*100);
  quickHearingView=hearingView(episode.nr);
  $('quickRateContent').innerHTML=`<div class="quick-rate-progress-copy"><span>Folge ${position} von ${total}</span><strong>${Math.round(progress)} %</strong></div><div class="quick-rate-progress" role="progressbar" aria-label="Fortschritt der Schnellbewertung" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${position}"><span style="width:${progress}%"></span></div><div class="quick-rate-card"><span class="episode-number">${episode.nr>=10000?'✦':episode.nr}</span><small>Folge ${episode.nr}</small><button class="quick-rate-title" data-open-episode="${episode.nr}" aria-label="Details zu ${esc(episode.titel)} öffnen"><h3>${esc(episode.titel)}</h3></button><p class="muted quick-rate-meta">${metaLine(episode)}</p><div class="quick-rate-actions">${['minus','neutral','plus','super'].map((rating)=>`<button class="${rating}" data-quick-rating="${rating}" aria-label="${RATING_LABELS[rating]}">${symbols[rating]}</button>`).join('')}</div><div class="quick-rate-navigation"><button class="button secondary" data-quick-action="back" ${canGoBack?'':'disabled'}>← Zurück</button><button class="button secondary" data-quick-action="unheard">Nicht gehört</button><button class="button ghost" data-quick-action="skip">Überspringen</button></div><p class="muted quick-rate-profile">${count} ${count===1?'Bewertung':'Bewertungen'} · Profil ${count>=18?'stark':count>=7?'mittel':'im Aufbau'}</p><small class="quick-rate-hint">Du kannst jede Bewertung später jederzeit ändern.</small></div>`;
}
function advanceQuickRate() { appState.quickRateIndex+=1; renderQuickRate(); }
async function handleQuickRate(action){
  if(action.dataset.quickAction==='back'){await restoreQuickRateStep();return;}
  const episode=appState.quickRateQueue[appState.quickRateIndex];
  if(!episode)return;
  const view=quickHearingView;
  try{
    let change=null;
    if(action.dataset.quickRating){
      change=await setRating(episode.nr,action.dataset.quickRating,{capture:true,visible:null,expectedEpoch:view.epoch});
    }else if(action.dataset.quickAction==='unheard'&&view.heard){
      if(!await confirmHearingClear(view))return;
      change=await setHeard(episode.nr,false,{expected:view.revision,expectedEpoch:view.epoch,capture:true});
    }
    captureQuickRateStep(episode,change);
    if(action.dataset.quickRating&&profileRatingCount()%5===0)toast('Dein Geschmacksprofil wurde verbessert.');
    advanceQuickRate();renderHome();renderRanking();
  }catch(error){
    await syncUser().catch(console.error);
    renderQuickRate();
    toast(error.message||'Die Auswahl konnte nicht gespeichert werden.','warning');
  }
}
function renderFeedback() {
  const episode=getEpisode(appState.recommendationNr); if (!episode) return; const options=feedbackOptions(episode);
  $('feedbackContent').innerHTML=`<p class="muted">Wähle, welcher Teil von „${esc(episode.titel)}“ künftig stärker oder schwächer gewichtet werden soll.</p><div class="feedback-options">${options.map((item)=>`<article class="feedback-option"><strong>${esc(item.label)}</strong><div><button class="button secondary" data-feedback-key="${esc(item.key)}" data-feedback-direction="-1" ${actionEpoch()}>Weniger davon</button><button class="button secondary" data-feedback-key="${esc(item.key)}" data-feedback-direction="1" ${actionEpoch()}>Mehr davon</button></div></article>`).join('')}</div>`; openDialog('feedbackDialog');
}

function backupStatusHtml() {
  const current=activityCount();
  const last=Number(appState.user.settings.lastBackupActivityCount)||0;
  const changed=Math.max(0,current-last);
  const at=appState.user.settings.lastBackupAt;
  const due=backupDue();
  const ratings=profileRatingCount();
  const listens=appState.user.history.length;
  const playlists=appState.user.playlists.length;
  return `<div class="settings-status-head"><span class="settings-status-dot ${due?'warning':at?'good':'neutral'}" aria-hidden="true"></span><div><strong>${due?'Backup empfohlen':at?'Backup vorhanden':'Noch kein Backup'}</strong><small>${at?`Letzter Export ${esc(formatRelativeDate(at))}`:'Deine Daten liegen nur lokal auf diesem Gerät.'}</small></div></div><div class="settings-status-grid"><div><span>Seit Backup</span><strong>${at?changed:'—'}</strong></div><div><span>Bewertungen</span><strong>${ratings}</strong></div><div><span>Hörvorgänge</span><strong>${listens}</strong></div><div><span>Playlists</span><strong>${playlists}</strong></div></div>${due?'<p>Seit der letzten Sicherung hat sich genug verändert, dass ein neuer Export sinnvoll ist.</p>':''}`;
}
function catalogStatusHtml() {
  const now=Date.now();
  const released=appState.catalog.filter(completionEligibleEpisode).length;
  const future=appState.catalog.filter((episode)=>episode.releaseDate&&new Date(episode.releaseDate).getTime()>now).length;
  const placeholders=appState.catalog.filter((episode)=>episode.collection==='main'&&!episode.releaseDate&&episode.completionEligible!==true).length;
  const extras=appState.catalog.filter((episode)=>episode.completionEligible===false).length;
  const covers=appState.catalog.filter((episode)=>episode.coverUrl).length;
  const online=navigator.onLine!==false;
  const rockyStatus=appState.rockyUpdatedAt?`Rocky Beach ${esc(formatRelativeDate(appState.rockyUpdatedAt))}`:'Rocky Beach: lokaler Ersatzstand';
  return `<div class="settings-status-head"><span class="settings-status-dot ${online?'good':'neutral'}" aria-hidden="true"></span><div><strong>${online?'Katalog bereit':'Offline · lokaler Katalog aktiv'}</strong><small>${appState.metadataUpdatedAt?`Online-Metadaten ${esc(formatRelativeDate(appState.metadataUpdatedAt))} · ${rockyStatus}`:rockyStatus}</small></div></div><div class="settings-status-grid"><div><span>Einträge</span><strong>${appState.catalog.length}</strong></div><div><span>Für 100 %</span><strong>${released}</strong></div><div><span>Cover</span><strong>${covers}</strong></div><div><span>Vorschau</span><strong>${future+placeholders}</strong></div></div><p>${future} angekündigt · ${placeholders} Platzhalter · ${extras} Zusatzinhalte außerhalb des normalen 100%-Zählers.</p>`;
}
function diagnosticsText() {
  const status=navigator.serviceWorker?.controller?'aktiv':'nicht kontrolliert',covers=appState.catalog.filter((episode)=>episode.coverUrl).length,providers=appState.catalog.reduce((max,episode)=>Math.max(max,streamingOptions(episode).length),0);
  return [`App-Version: ${APP_VERSION}`,`Katalog: ${appState.catalog.length} Folgen`,`Cover verfügbar: ${covers}`,`Streamingdienste: bis zu ${providers}`,`Metadaten aktualisiert: ${formatRelativeDate(appState.metadataUpdatedAt)}`,`Rocky-Beach-Daten: ${appState.rockyUpdatedAt?formatRelativeDate(appState.rockyUpdatedAt):'lokaler Ersatzstand'}`,`Persönliche Zustände: ${Object.keys(appState.user.episodes).length}`,`Bewertungen: ${profileRatingCount()}`,`Playlists: ${appState.user.playlists.length}`,`Warteschlange: ${appState.user.settings.queue.length}`,`Service Worker: ${status}`,`IndexedDB: ${'indexedDB' in window?'verfügbar':'nicht verfügbar'}`].join('\n');
}
const appearanceMedia=window.matchMedia('(prefers-color-scheme: dark)');
function applyAppearance(){
  const choice=appState.user?.settings?.appearance||'dark';
  const theme=choice==='system'?(appearanceMedia.matches?'dark':'light'):choice;
  document.documentElement.dataset.theme=theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='light'?'#f4f5f8':'#08090c');
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content',theme);
  $$('[data-appearance]').forEach(button=>{const active=button.dataset.appearance===choice;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
}
function renderSettings() {
  applyAppearance();
  document.documentElement.classList.toggle('fk-motion-reduced',appState.user.settings.reducedMotion);
  $('reducedMotion').checked=appState.user.settings.reducedMotion;
  $('streamingServiceSelect').value=appState.user.settings.preferredService; $('preferredServiceOnly').checked=appState.user.settings.preferredServiceOnly; $$('[data-episode-view]').forEach((button)=>{const active=button.dataset.episodeView===appState.user.settings.episodeView;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  if($('backupStatusCard')) $('backupStatusCard').innerHTML=backupStatusHtml();
  if($('catalogStatusCard')) $('catalogStatusCard').innerHTML=catalogStatusHtml();
  $('diagnosticsCard').innerHTML=diagnosticsText().split('\n').map((line)=>{const [label,...rest]=line.split(': ');return`<div class="diagnostic"><span>${esc(label)}</span><strong>${esc(rest.join(': '))}</strong></div>`;}).join('');
  $('stopArchiveDebug').classList.toggle('hidden',!appState.debugArchivePreview);
}
function populateSelects() {
  const authors=[...new Set(appState.catalog.flatMap(authorNames))].sort((a,b)=>a.localeCompare(b,'de'));
  const eras=[...new Set(appState.catalog.map((episode)=>episode.era).filter(Boolean))];
  const years=[...new Set(appState.catalog.map((episode)=>episode.year).filter(Boolean))].sort((a,b)=>b-a);
  const authorOptions=authors.map((value)=>`<option>${esc(value)}</option>`).join('');
  const eraOptions=eras.map((value)=>`<option>${esc(value)}</option>`).join('');

  $('authorFilter').innerHTML='<option value="all">Alle</option>'+authorOptions;
  $('smartAuthor').innerHTML='<option value="all">Alle</option>'+authorOptions;
  $('recommendationAuthor').innerHTML='<option value="all">Alle Autoren</option>'+authorOptions;
  $('eraFilter').innerHTML='<option value="all">Alle</option>'+eraOptions;
  $('recommendationEra').innerHTML='<option value="all">Alle Ären</option>'+eraOptions;
  $('yearFilter').innerHTML='<option value="all">Alle</option>'+years.map((value)=>`<option>${value}</option>`).join('');

  appState.authorFilter=authors.includes(appState.authorFilter)?appState.authorFilter:'all';
  appState.eraFilter=eras.includes(appState.eraFilter)?appState.eraFilter:'all';
  appState.recommendationAuthor=authors.includes(appState.recommendationAuthor)?appState.recommendationAuthor:'all';
  appState.recommendationEra=eras.includes(appState.recommendationEra)?appState.recommendationEra:'all';

  renderGroupFilters();
  for(const context of ['episodes','recommendation','smart'])renderTagPicker(context);
  $('recommendationGroup').value=appState.recommendationGroup;
  renderTagPicker('recommendation');
  $('authorFilter').value=appState.authorFilter;
  $('eraFilter').value=appState.eraFilter;
  $('recommendationStatus').value=['unheard','heard','all'].includes(appState.recommendationStatus)?appState.recommendationStatus:'unheard';
  $('recommendationAuthor').value=appState.recommendationAuthor;
  $('recommendationEra').value=appState.recommendationEra;
  appState.yearFilter=years.map(String).includes(String(appState.yearFilter))?String(appState.yearFilter):'all'; $('yearFilter').value=appState.yearFilter;
  $('episodeSort').value=appState.sort;
}
let importView=null;
function renderImportPreview(candidate) {
  importView={expected:personalDataRevision(),expectedEpoch:userWriteEpoch()};
  appState.importCandidate=candidate; const preview=backupPreview(candidate); $('importPreview').innerHTML=`<p>Backup ${preview.exportedAt?`vom <strong>${formatDate(preview.exportedAt)}</strong>`:'ohne Datumsangabe'} · Version ${esc(preview.version)}</p><div class="import-summary"><div><strong>${preview.episodeStates}</strong><span>Folgenstände</span></div><div><strong>${preview.playlists}</strong><span>Playlists</span></div><div><strong>${preview.pinned}</strong><span>Anheftungen</span></div><div><strong>${preview.history}</strong><span>Verlaufseinträge</span></div></div><p class="muted">${preview.conflicts} Einträge unterscheiden sich vom aktuellen Stand.</p>${candidate.warnings?.length?`<p class="muted">Hinweise zur Sicherung: ${esc(candidate.warnings.join(' · '))}. Übernimm diese Daten nur, wenn du den Unterschied akzeptierst.</p>`:''}<div class="button-row"><button class="button primary" data-import-mode="merge">Zusammenführen</button><button class="button danger" data-import-mode="replace">Ersetzen</button></div><p class="muted">Beim Ersetzen wird vorher automatisch dein aktueller Stand heruntergeladen und lokal gesichert.${preview.episodeStates===0&&preview.history===0?' Diese Sicherung enthält keine Hörstände. Beim Ersetzen werden bestehende Hörstände aus dem aktuellen Profil entfernt.':''}</p>`; openDialog('importDialog');
}
function releaseVersionParts(version) {
  return String(version||'').split('.').map((part)=>Number(part)||0);
}
function latestReleaseNoteVersion() {
  return Object.keys(RELEASE_NOTES).sort((a,b)=>{
    const av=releaseVersionParts(a),bv=releaseVersionParts(b);
    for(let index=0;index<Math.max(av.length,bv.length);index++){
      const diff=(bv[index]||0)-(av[index]||0);
      if(diff) return diff;
    }
    return 0;
  })[0]||null;
}
function renderWhatsNew(version=APP_VERSION) {
  const notes=RELEASE_NOTES[version];
  if(!notes) return false;
  $('whatsNewTitle').textContent=notes.title;
  $('whatsNewContent').innerHTML=`
    <p>${esc(notes.intro)}</p>
    <div class="release-note-list">
      ${notes.items.map(([title,text])=>`<article class="release-note-item"><strong>${esc(title)}</strong><span>${esc(text)}</span></article>`).join('')}
    </div>
    <button class="button primary full" data-close-dialog="whatsNewDialog">Verstanden</button>
    <button class="button ghost full" id="openFullChangelogFromUpdate">Changelog auf GitHub öffnen ↗</button>
  `;
  $('openFullChangelogFromUpdate')?.addEventListener('click',()=>{
    window.open('https://github.com/LetsMAgic/fallkartei/blob/main/CHANGELOG.md','_blank','noopener,noreferrer');
  });
  openDialog('whatsNewDialog');
  return true;
}
function showWhatsNew({markSeen=true,version=APP_VERSION,allowPrevious=false}={}) {
  let displayVersion=version;
  if(!RELEASE_NOTES[displayVersion]&&allowPrevious) displayVersion=latestReleaseNoteVersion();
  if(!displayVersion||!renderWhatsNew(displayVersion)) return false;

  // Nur ein relevanter Release mit eigenem RELEASE_NOTES-Eintrag gilt als
  // automatisch "gesehen". Minor-Patches ohne Eintrag bleiben vollständig still.
  if(markSeen&&displayVersion===APP_VERSION&&appState.user?.settings?.lastVersionSeen!==APP_VERSION){
    appState.user.settings.lastVersionSeen=APP_VERSION;
    saveUser();
  }
  return true;
}
function openProjectPage(path) {
  window.open(`https://github.com/LetsMAgic/fallkartei/blob/main/${path}`,'_blank','noopener,noreferrer');
}

function renderTutorial(step=0) {
  const steps=[
    {icon:'ID',title:'Dein Profil',text:'Die Fallkartei funktioniert ohne Account und ohne echten Namen. Ein Anzeigename ist freiwillig, kann frei gewählt werden und bleibt ausschließlich lokal auf deinem Gerät.'},
    {icon:'⌕',title:'Folge finden',text:'Auf der Startseite bekommst du sofort einen passenden Vorschlag. Laufzeit, Stimmung, Ära, Autor und Hörstatus kannst du optional einschränken.'},
    {icon:'★',title:'Bewerten',text:'Ordne jede Folge danach ein, wie sie dir persönlich gefallen hat.'},
    {icon:'↓',title:'Daten sichern',text:'Deine Trackingdaten bleiben lokal auf deinem Gerät. Exportiere regelmäßig ein JSON-Backup, besonders vor einem Gerätewechsel.'}
  ];
  const item=steps[step]; $('tutorialTitle').textContent=item.title;
  if(step===0){const name=cleanProfileName(appState.user.settings.profileName);$('tutorialContent').innerHTML=`<div class="tutorial-profile-step"><div id="tutorialInitialsPreview" class="profile-editor-avatar ${name?'':'empty'}" aria-hidden="true">${esc(profileInitials(name)||'?')}</div><p>${esc(item.text)}</p><label><span>Anzeigename <small>optional</small></span><input id="tutorialProfileName" maxlength="24" autocomplete="nickname" value="${esc(name)}" placeholder="Zum Beispiel Niklas oder RockyFan"></label><small class="quick-rate-hint">Du kannst den Namen später jederzeit ändern oder vollständig entfernen.</small><div class="tutorial-dots">${steps.map((_,index)=>`<span class="${index===step?'active':''}"></span>`).join('')}</div><button class="button primary full" data-tutorial-profile-save>Speichern und weiter</button><button class="text-button" data-tutorial-profile-skip>Ohne Namen fortfahren</button></div>`;openDialog('tutorialDialog');return;}
  const ratingGuide=step===2?`<div class="tutorial-rating-guide"><div><b>−</b><span><strong>Minus</strong><small>Hat dir nicht gefallen.</small></span></div><div><b>0</b><span><strong>Neutral</strong><small>War okay – weder besonders gut noch schlecht.</small></span></div><div><b>+</b><span><strong>Plus</strong><small>Hat dir gut gefallen.</small></span></div><div><b>★</b><span><strong>Super</strong><small>Gehört zu deinen Lieblingsfolgen.</small></span></div></div><small class="tutorial-rating-note">Eine Bewertung markiert die Folge automatisch als gehört.</small>`:'';
  $('tutorialContent').innerHTML=`<div class="quick-rate-card"><div class="tutorial-visual">${item.icon}</div><p>${esc(item.text)}</p>${ratingGuide}<div class="tutorial-dots">${steps.map((_,index)=>`<span class="${index===step?'active':''}"></span>`).join('')}</div><button class="button primary full" data-tutorial-next="${step}">${step===steps.length-1?'App benutzen':'Weiter'}</button>${step<steps.length-1?'<button class="text-button" data-tutorial-skip>Überspringen</button>':''}</div>`; openDialog('tutorialDialog');
}

function pageScroller(page=appState.page) {
  return document.querySelector(`.page[data-page="${CSS.escape(String(page||''))}"]`);
}
function scrollTabToTop(page,{smooth=false}={}) {
  const scroller=pageScroller(page);
  if(!scroller) return;
  const reduced=appState.user.settings.reducedMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  scroller.scrollTo({
    top:0,
    left:0,
    behavior:smooth&&!reduced?'smooth':'auto',
  });
}
function navigate(page,{restore=true,topIfActive=false,updateUrl=true}={}) {
  if($('toast')?.dataset.type==='warning')hideToast();
  const target=pageScroller(page);
  if(!target) return;

  if(page===appState.page&&topIfActive) {
    scrollTabToTop(page,{smooth:true});
    return;
  }
  if(page===appState.page) {
    if(!restore) scrollTabToTop(page);
    return;
  }

  // Jede Hauptseite ist ihr eigener Scrollcontainer. Beim Ausblenden bleibt
  // scrollTop direkt am Element erhalten; es muss nichts am Fenster bewegt werden.
  if(!restore) target.scrollTop=0;

  appState.page=page;
  $$('.page').forEach((node)=>node.classList.toggle('active',node===target));
  $$('.bottom-nav [data-go]').forEach((button)=>{
    const active=button.dataset.go===page;
    button.classList.toggle('active',active);
    if(active) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
  });
  if(updateUrl) history.replaceState(null,'',page==='home'?'./':`#${page}`);
}
function refreshViews(detailNr=null) {
  renderHome();
  renderEpisodes();
  renderRanking();
  renderPlaylists();
  renderSettings();
  if(detailNr&&$('episodeDialog').open) {
    renderEpisodeDetail(detailNr,{preserveScroll:true});
  }
}
function pulseAction(nr,action,rating=null){
  if(appState.user.settings.reducedMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
  const scope=$('episodeDialog').open?$('episodeDialog'):pageScroller(appState.page);
  if(!scope)return;
  scope.querySelectorAll('[data-action][data-nr]').forEach(node=>{
    if(Number(node.dataset.nr)!==Number(nr)||node.dataset.action!==action||(rating&&node.dataset.rating!==rating))return;
    if(!node.getClientRects().length)return;
    node.classList.add('fk-action-pulse');
    node.addEventListener('animationend',()=>node.classList.remove('fk-action-pulse'),{once:true});
  });
}
async function toggleHeardAction(nr,view) {
  const heard=!view.heard;
  if(heard&&!availableEpisode(getEpisode(nr))){if(!await confirmAction({title:'Vor Veröffentlichung gehört?',text:'Markiere die Folge nur als gehört, wenn du bereits Vorabzugang hattest.',accept:'Vorab gehört'}))return;}
  if(!heard&&!await confirmHearingClear(view))return;
  const wasQueued=appState.user.settings.queue.includes(Number(nr));
  try{
    const change=await setHeard(nr,heard,{expected:view.revision,expectedEpoch:view.epoch,capture:true}),nextStatus=change.status;
    if(nextStatus.heard)window.dispatchEvent(new Event('fallkartei-first-activity'));
    const message=nextStatus.heard?(wasQueued?'Als gehört markiert und aus „Als Nächstes“ entfernt.':'Als gehört markiert.'):'Auf ungehört gesetzt.';
    if(nextStatus.heard)toast(message);else reversibleUserAction(message,change.before,{detailNr:nr,committedAfter:change.after,epoch:change.epoch});
    refreshViews(nr);pulseAction(nr,'heard');
  }catch(error){await syncUser().catch(console.error);refreshViews(nr);toast(error.message||'Hörstatus konnte nicht gespeichert werden.','warning');}
}
async function handleRating(nr,rating,visible,expectedEpoch) {
  if(!availableEpisode(getEpisode(nr))&&!statusOf(nr).heard){if(!await confirmAction({title:'Vor Veröffentlichung gehört?',text:'Diese Folge ist noch nicht regulär erschienen. Falls du sie bereits vorab gehört hast, kannst du sie trotzdem bewerten.',accept:'Vorab gehört'}))return;}
  const wasQueued=appState.user.settings.queue.includes(Number(nr));
  try{
    const status=await setRating(nr,rating,{visible,expectedEpoch});
    if(status.heard)window.dispatchEvent(new Event('fallkartei-first-activity'));
    const message=status.rating?`${RATING_LABELS[status.rating]} gespeichert.`:'Bewertung entfernt.';
    refreshViews(nr);pulseAction(nr,'rate',rating);
    toast(wasQueued&&status.heard?`${message} Aus „Als Nächstes“ entfernt.`:message);
  }catch(error){await syncUser().catch(console.error);refreshViews(nr);toast(error.message||'Bewertung konnte nicht gespeichert werden.','warning');}
}
async function changeVisibleList(mutate,{epoch,detailNr=null,playlistId=null,message,undo=false}){
  try{
    const change=await commitPersonalAction(mutate,{capture:undo,expectedEpoch:epoch});
    refreshViews(detailNr);
    if(playlistId&&$('playlistDialog').open)renderPlaylistDetail(playlistId);
    if(change.result&&undo)reversibleUserAction(message,change.before,{detailNr,playlistId,committedAfter:change.after,epoch:change.epoch});
    else if(change.result&&message)toast(message);
    return change;
  }catch(error){
    await syncUser().catch(console.error);
    refreshViews(detailNr);
    if(playlistId&&$('playlistDialog').open){
      if(getPlaylist(playlistId))renderPlaylistDetail(playlistId);
      else closeDialog('playlistDialog');
    }
    toast(error.message||'Die Änderung wurde nicht gespeichert.','warning');
    return null;
  }
}
function changePlaylistMember(id,nr,include,{epoch,detailNr=null,playlistId=null}){
  return changeVisibleList(user=>{
    const playlist=requirePlaylist(user,id);
    if(!setListMembership(playlist.episodeNrs,nr,include))return false;
    playlist.updatedAt=nowIso();
    return true;
  },{epoch,detailNr,playlistId,message:include?'Zur Playlist hinzugefügt.':'Aus Playlist entfernt.',undo:!include});
}
async function sharePlaylist(id) {
  const playlist=getPlaylist(id); if (!playlist) return; const text=[playlist.name||playlist.title,...playlist.episodes.map((episode)=>`${episode.nr}. ${episode.titel}`)].join('\n');
  try { if (navigator.share) await navigator.share({title:playlist.name||playlist.title,text}); else { await navigator.clipboard.writeText(text); toast('Playlist kopiert.'); } } catch(error) { if(error?.name!=='AbortError') toast('Teilen nicht möglich.','error'); }
}

function bindDelegatedEvents() {
  document.addEventListener('click',async(event)=>{
    const close=event.target.closest('[data-close-dialog]'); if(close){closeDialog(close.dataset.closeDialog);return;}
    const go=event.target.closest('[data-go]'); if(go){const page=go.dataset.go; const closeId=go.dataset.closeDialog;if(closeId)closeDialog(closeId);const isBottomTab=Boolean(go.closest('.bottom-nav'));navigate(page,{topIfActive:isBottomTab});return;}
    if(event.target?.id==='coverPreviewDialog'){closeDialog('coverPreviewDialog');return;}
    const coverPreview=event.target.closest('[data-cover-preview]'); if(coverPreview){renderCoverPreview(Number(coverPreview.dataset.coverPreview));return;}
    const openEpisode=event.target.closest('[data-open-episode]'); if(openEpisode){renderEpisodeDetail(Number(openEpisode.dataset.openEpisode));return;}
    const openPlaylist=event.target.closest('[data-open-playlist]'); if(openPlaylist){renderPlaylistDetail(openPlaylist.dataset.openPlaylist);return;}
    const tagOpen=event.target.closest('[data-open-tag]');if(tagOpen){const e=getEpisode(Number(tagOpen.dataset.tagEpisode));appState.groupFilter=e&&episodeGroup(e)==='archive'?'archive':'central';appState.collectionFilter='all';appState.availabilityFilter='all';appState.filter='all';appState.authorFilter=appState.eraFilter=appState.yearFilter='all';appState.search='';$('episodeSearch').value='';appState.tagFilters.episodes=normalizeTagFilter({tags:[tagOpen.dataset.openTag],includeSecondary:tagOpen.dataset.tagSecondary==='true'});appState.episodeRenderLimit=40;if($('episodeDialog').open)closeDialog('episodeDialog');populateSelects();persistFilters();navigate('episodes',{restore:false});renderEpisodes();return;}
    const tagControl=event.target.closest('[data-tag-context]');if(tagControl){const context=tagControl.dataset.tagContext,state=appState.tagFilters[context];if(state){const tag=tagControl.dataset.filterTag;if(tag)state.tags=state.tags.includes(tag)?state.tags.filter(t=>t!==tag):[...state.tags,tag];if(tagControl.dataset.tagMode)state.mode=tagControl.dataset.tagMode;if(tagControl.dataset.tagSecondary)state.includeSecondary=!state.includeSecondary;if(tagControl.dataset.tagReset)appState.tagFilters[context]=normalizeTagFilter();updateTagContext(context);}return;}
    const tagClear=event.target.closest('[data-clear-tag]');if(tagClear){appState.tagFilters.episodes.tags=appState.tagFilters.episodes.tags.filter(t=>t!==tagClear.dataset.clearTag);updateTagContext('episodes');return;}
    const clear=event.target.closest('[data-clear-filter]');if(clear){const key=clear.dataset.clearFilter;if(key==='all'||key==='group'){appState.groupFilter='central';appState.collectionFilter='all';}if(key==='all'||key==='availability')appState.availabilityFilter='all';if(key==='all')appState.tagFilters.episodes=normalizeTagFilter();if(key==='all'||key==='filter')appState.filter='all';if(key==='all'||key==='collection')appState.collectionFilter='all';if(key==='all'||key==='author')appState.authorFilter='all';if(key==='all'||key==='era')appState.eraFilter='all';if(key==='all'||key==='year')appState.yearFilter='all';if(key==='all'||key==='search'){appState.search='';$('episodeSearch').value='';}appState.episodeRenderLimit=40;populateSelects();persistFilters();renderEpisodes();return;}
    const quickAction=event.target.closest('[data-quick-rating],[data-quick-action]');
    if(quickAction){await handleQuickRate(quickAction);return;}
    const feedback=event.target.closest('[data-feedback-key]');
    if(feedback){
      try{
        await commitPersonalAction(user=>adjustFeatureFeedbackInUser(user,feedback.dataset.feedbackKey,Number(feedback.dataset.feedbackDirection)),
          {capture:false,expectedEpoch:renderedEpoch(feedback)});
        closeDialog('feedbackDialog');pickRecommendation();toast('Deine Präferenz wurde gespeichert.');
      }catch(error){toast(error.message||'Die Präferenz wurde nicht gespeichert.','warning');}
      return;
    }
    const importButton=event.target.closest('[data-import-mode]');
    if(importButton){
      const mode=importButton.dataset.importMode,candidate=appState.importCandidate,shown=importView;
      try{
        if(mode==='replace')await exportBackup({forceDownload:true});
        await applyImport(candidate,mode,shown);
      }catch(error){
        if(error.name==='ConflictError'&&shown.expectedEpoch===userWriteEpoch()){
          await syncUser().catch(console.error);
          renderImportPreview(candidate);
        }
        toast(error.message||'Import abgebrochen. Dein bisheriger Stand bleibt erhalten.','error');return;
      }
      closeDialog('importDialog');setStoredFilters();populateSelects();renderAll();toast(mode==='replace'?'Backup ersetzt aktuellen Stand.':'Backup wurde zusammengeführt.');return;
    }
    const tutorialProfileSave=event.target.closest('[data-tutorial-profile-save]');if(tutorialProfileSave){appState.user.settings.profileName=cleanProfileName($('tutorialProfileName')?.value);appState.user.settings.profileSetupSeen=true;saveUser();renderTutorial(1);return;}
    if(event.target.closest('[data-tutorial-profile-skip]')){appState.user.settings.profileSetupSeen=true;saveUser();renderTutorial(1);return;}
    const tutorialNext=event.target.closest('[data-tutorial-next]'); if(tutorialNext){const step=Number(tutorialNext.dataset.tutorialNext);if(step>=3){appState.user.settings.tutorialCompleted=true;saveUser();closeDialog('tutorialDialog');}else renderTutorial(step+1);return;}
    if(event.target.closest('[data-tutorial-skip]')){appState.user.settings.tutorialCompleted=true;saveUser();closeDialog('tutorialDialog');return;}
    const action=event.target.closest('[data-action]'); if(!action)return; const nr=Number(action.dataset.nr);
    if(['rate','heard','add-listen'].includes(action.dataset.action)&&episodeAvailability(getEpisode(nr))==='announced'){return;}
    switch(action.dataset.action){
      case'rate':await handleRating(nr,action.dataset.rating,action.dataset.visibleRating||null,renderedEpoch(action));break;
      case'heard':await toggleHeardAction(nr,renderedHearingView(action));break;
      case'resolve-note-conflict':{
        const {conflictNote}=action.dataset,conflictRevision=action.closest(".note-conflict")?.dataset.conflictRevision,epoch=renderedEpoch(action);
        if(!await confirmAction({title:'Notizfassung übernehmen?',text:'Die gewählte Fassung wird als deine Notiz gespeichert. Andere Konfliktfassungen werden entfernt.',accept:'Übernehmen'}))break;
        try{await resolveNoteConflict(nr,JSON.parse(conflictNote),conflictRevision,{expectedEpoch:epoch});renderEpisodeDetail(nr,{preserveScroll:true});toast('Notizfassung übernommen.');}
        catch(error){await syncUser().catch(console.error);renderEpisodeDetail(nr,{preserveScroll:true});toast(error.message||'Die Notiz konnte nicht übernommen werden.','warning');}
        break;
      }
      case'add-listen':try{await addListen(nr,{expectedEpoch:renderedEpoch(action)});toast('Weiterer Hörvorgang hinzugefügt.');refreshViews(nr);}catch(error){await syncUser().catch(console.error);refreshViews(nr);toast(error.message||'Hörvorgang konnte nicht gespeichert werden.','warning');}break;
      case'share-episode-link':await shareEpisodeLink(nr);break;
      case'delete-listen':{
        const listenId=action.dataset.listenId;
        const view=renderedHearingView(action),{total,dated,undated}=view;
        const last=total===1;
        const yes=await confirmAction({
          title:'Hörvorgang löschen?',
          text:last
            ?'Das ist der einzige Hörvorgang (1 datierter Termin). Die Folge wird auf ungehört gesetzt und eine vorhandene Bewertung entfernt. Notiz und Playlists bleiben erhalten.'
            :`Von insgesamt ${total} Hörvorgängen sind ${dated} datiert und ${undated} ohne Datum. Nur dieser datierte Termin wird gelöscht. ${total-1} Hörvorgänge, Hörstatus und Bewertung bleiben erhalten.`,
          accept:'Hörvorgang löschen'
        });
        if(!yes) break;
        try{
          const result=await removeListen(listenId,{expectedLast:last,expected:view.revision,expectedEpoch:view.epoch});
          refreshViews(nr);
          if(result)reversibleUserAction(result.remaining===0?'Hörvorgang entfernt und Folge auf ungehört gesetzt.':'Hörvorgang entfernt.',result.before,{detailNr:nr,removal:result});
          else toast('Dieser Hörtermin wurde bereits entfernt.','warning');
        }catch(error){await syncUser().catch(console.error);refreshViews(nr);toast(error.message||'Der Hörtermin konnte nicht gelöscht werden.','warning');}
        break;
      }
      case'clear-playlist-search':
        appState.playlistSearch='';
        if($('playlistEpisodeSearch')) $('playlistEpisodeSearch').value='';
        renderPlaylistSearchResults(action.dataset.playlistId||appState.currentPlaylistId);
        break;
      case'pin':
      case'queue':{
        const pin=action.dataset.action==='pin',include=action.dataset.member==='false';
        const message=pin?(include?'Folge angeheftet.':'Anheftung entfernt.'):(include?'Zur Warteschlange hinzugefügt.':'Aus „Als Nächstes“ entfernt.');
        const change=await changeVisibleList(user=>setListMembership(pin?user.pinned:user.settings.queue,nr,include,{prepend:pin}),
          {epoch:renderedEpoch(action),detailNr:nr,message,undo:!include});
        if(change?.result)pulseAction(nr,action.dataset.action);
        break;
      }
      case'queue-up':
      case'queue-down':{
        const shown=queueView,direction=action.dataset.action==='queue-up'?-1:1;
        await changeVisibleList(user=>moveListMember(user.settings.queue,nr,direction,shown.items),{epoch:shown.epoch});
        break;
      }
      case'queue-remove':{
        await changeVisibleList(user=>setListMembership(user.settings.queue,nr,false),
          {epoch:queueView.epoch,message:'Aus „Als Nächstes“ entfernt.',undo:true});
        break;
      }
      case'snooze':snoozeRecommendation(nr);appState.recommendationNr=null;renderHome();toast('Die Folge wird sieben Tage nicht empfohlen.');break;case'hide-recommendation':hideRecommendation(nr);appState.recommendationNr=null;renderHome();toast('Die Folge wurde ausgeblendet.');break;
      case'archive-badge':{
        archiveBadgeTapCount+=1;
        clearTimeout(archiveBadgeTapTimer);
        action.classList.remove('tap-pulse');void action.offsetWidth;action.classList.add('tap-pulse');
        archiveBadgeTapTimer=setTimeout(()=>{archiveBadgeTapCount=0;action.classList.remove('tap-pulse');},1500);
        if(archiveBadgeTapCount>=3){archiveBadgeTapCount=0;clearTimeout(archiveBadgeTapTimer);renderArchiveDossier();}
        break;
      }
      case'archive-open-profile':closeDialog('archiveCelebrationDialog');renderProfile();break;
      case'archive-relisten':
        closeDialog('archiveCelebrationDialog');
        appState.recommendationStatus='heard';
        appState.recommendationNr=null;
        appState.recommendationSessionHistory=[];
        $('recommendationStatus').value='heard';
        navigate('home',{restore:false});
        pickRecommendation();
        break;
      case'copy-archive-code':{
        const code=action.dataset.code||getArchiveCode();
        try {
          await navigator.clipboard.writeText(code);
          toast('Archivcode kopiert.');
        } catch {
          toast('Archivcode konnte nicht kopiert werden.','warning');
        }
        break;
      }
      case'open-fourth-question-mark':renderFourthQuestionMarkCase();break;
      case'fourth-question-mark-banner':renderFourthQuestionMarkCase();break;
      case'archive-share-style':{
        const style=setArchiveShareStyle(action.dataset.style);
        renderProfile();
        toast(style==='gold'?'Archivgold-Hintergrund aktiviert.':'Normaler Hintergrund aktiviert.');
        break;
      }
      case'open-annual':openAnnual();break;case'share-annual':await shareAnnualImage();break;case'share-profile':await shareProfileImage();break;case'edit-profile':closeDialog('profileDialog');openProfileEditor({returnTo:'profile'});break;case'open-quick-rate':closeDialog('profileDialog');openQuickRate();break;case'open-my-ratings':appState.ranking='mine';renderRanking();closeDialog('profileDialog');navigate('ranking',{restore:false});break;case'rate-focus':$('episodeDialogBody').querySelector('.rating-buttons')?.scrollIntoView({behavior:'smooth',block:'center'});break;case'new-playlist-with':openPlaylistEditor(null,nr);break;
      case'queue-playlist':{
        const shown=playlistDetailView;
        await changeVisibleList(user=>{
          if(shown.revision&&playlistRevision(requirePlaylist(user,shown.id))!==shown.revision)
            throw conflictError('Die Playlist wurde geändert. Bitte prüfe die aktuelle Liste.');
          for(const nr of shown.items)if(getEpisode(nr))setListMembership(user.settings.queue,nr,true);
          return true;
        },{epoch:shown.epoch,playlistId:shown.id,message:`${shown.items.filter(getEpisode).length} Folgen vorgemerkt.`});
        break;
      }
      case'share-playlist':await sharePlaylist(action.dataset.playlistId);break;
      case'playlist-up':
      case'playlist-down':{
        const shown=playlistDetailView,id=action.dataset.playlistId,direction=action.dataset.action==='playlist-up'?-1:1;
        await changeVisibleList(user=>{
          const playlist=requirePlaylist(user,id);
          if(!moveListMember(playlist.episodeNrs,nr,direction,shown.items))return false;
          playlist.updatedAt=nowIso();
          return true;
        },{epoch:shown.epoch,playlistId:id});
        break;
      }
      case'playlist-remove':
      case'playlist-add':{
        const id=action.dataset.playlistId;
        await changePlaylistMember(id,nr,action.dataset.action==='playlist-add',{epoch:playlistDetailView.epoch,playlistId:id});
        break;
      }
      case'inline-playlist-edit':startInlinePlaylistEdit(action.dataset.playlistId,action.dataset.field);break;
      case'edit-playlist':{const id=action.dataset.playlistId;closeDialog('playlistDialog');openPlaylistEditor(id);break;}
      case'delete-playlist':{
        const id=action.dataset.playlistId,shown=action.closest('#playlistDialog')?playlistDetailView:playlistCardViews.get(id);
        if(!shown||!await confirmAction({title:'Playlist löschen?',text:`„${shown.name}“ wird gelöscht. Die enthaltenen Folgen und Bewertungen bleiben erhalten.`,accept:'Playlist löschen'}))break;
        const change=await changeVisibleList(user=>{
          if(playlistRevision(requirePlaylist(user,id))!==shown.revision)
            throw conflictError('Die Playlist wurde seit der Anzeige geändert. Bitte prüfe sie vor dem Löschen erneut.');
          user.playlists=user.playlists.filter(playlist=>playlist.id!==id);
          return true;
        },{epoch:shown.epoch,message:'Playlist gelöscht.',undo:true});
        if(change&&$('playlistDialog').open)closeDialog('playlistDialog');
        break;
      }
      case'smart-regenerate':{if(appState.smartPlaylistOptions)await createSmartPlaylistPreview(appState.smartPlaylistOptions,{regenerate:true});break;}
      case'smart-remove':{const draft=appState.smartPlaylistDraft;if(draft){draft.episodes=draft.episodes.filter((episode)=>episode.nr!==nr);draft.episodeNrs=draft.episodes.map((episode)=>episode.nr);draft.duration=draft.episodes.reduce((sum,episode)=>sum+(episode.durationMin||0),0);renderSmartPlaylistPreview();}break;}
      case'smart-queue':{
        const draft=appState.smartPlaylistDraft;
        if(!draft?.episodes.length)break;
        const change=await changeVisibleList(user=>{
          for(const episode of draft.episodes)setListMembership(user.settings.queue,episode.nr,true);
          return true;
        },{epoch:draft.epoch,message:`${draft.episodes.length} Vorschläge wurden als Nächstes vorgemerkt.`});
        if(change)closeDialog('smartPlaylistDialog');
        break;
      }
      case'smart-save':{
        const draft=appState.smartPlaylistDraft;
        if(!draft?.episodes.length)break;
        const change=await changeVisibleList(user=>{
          user.settings.playlistTab='mine';
          return createPlaylistInUser(user,{name:draft.name,description:draft.description,episodeNrs:draft.episodes.map(episode=>episode.nr),generated:true});
        },{epoch:draft.epoch,message:`Playlist mit ${draft.episodes.length} Folgen gespeichert.`});
        if(change){
          appState.playlistTab='mine';
          closeDialog('smartPlaylistDialog');
          renderPlaylistDetail(change.result.id);
        }
        break;
      }
      case'detail-prev':{const previous=detailNeighbors(appState.detailNr).prev;if(previous)renderEpisodeDetail(previous.nr);break;}case'detail-next':{const next=detailNeighbors(appState.detailNr).next;if(next)renderEpisodeDetail(next.nr);break;}
    }
  });
}
function setupZoomLock() {
  const preventGesture=(event)=>event.preventDefault();
  document.addEventListener('gesturestart',preventGesture,{passive:false});
  document.addEventListener('gesturechange',preventGesture,{passive:false});
  document.addEventListener('gestureend',preventGesture,{passive:false});
  document.addEventListener('wheel',(event)=>{
    if(event.ctrlKey||event.metaKey) event.preventDefault();
  },{passive:false});
  document.addEventListener('keydown',(event)=>{
    if(!(event.ctrlKey||event.metaKey)) return;
    if(['+','-','=','0'].includes(event.key)) event.preventDefault();
  });
}
function bindStaticEvents() {
  $('drawRandomCase').addEventListener('click',drawRandomCase);
  $('randomCaseDialog').addEventListener('close',()=>{if(randomDrawPending){randomDrawToken++;randomDrawPending=false;$('drawRandomCase').disabled=false;}});
  $('annualYear').addEventListener('change',event=>renderAnnual(Number(event.target.value)));
  {const onChange=()=>{if(appState.user?.settings?.appearance==='system')applyAppearance();};if(appearanceMedia.addEventListener)appearanceMedia.addEventListener('change',onChange);else appearanceMedia.addListener?.(onChange);}
  $$('[data-appearance]').forEach(button=>button.addEventListener('click',()=>{appState.user.settings.appearance=button.dataset.appearance;applyAppearance();saveUser();}));
  bindDelegatedEvents(); $('profileButton').addEventListener('click',openProfileEntry); $('findRecommendation').addEventListener('click',pickRecommendation); $('anotherRecommendation').addEventListener('click',pickRecommendation); $('recommendationFeedback').addEventListener('click',renderFeedback); $('quickRateHome').addEventListener('click',openQuickRate);
  for (const [id,key] of [
    ['recommendationStatus','recommendationStatus'],
    ['recommendationTime','time'],
    ['recommendationMood','mood'],
    ['recommendationAuthor','recommendationAuthor'],
    ['recommendationEra','recommendationEra'],
    ['recommendationGroup','recommendationGroup'],
  ]) {
    $(id).addEventListener('change',(event)=>{
      appState[key]=event.target.value;
      if(key==='recommendationGroup')renderTagPicker('recommendation');
      appState.recommendationNr=null;
      appState.recommendationSessionHistory=[];
      setRecommendationNotice('');
      renderRecommendation();
    });
  }
  $('smartGroup').addEventListener('change',()=>renderTagPicker('smart'));
  $('episodeSearch').addEventListener('input',(event)=>{appState.search=event.target.value;appState.episodeRenderLimit=40;renderEpisodes();}); $('clearSearch').addEventListener('click',()=>{appState.search='';$('episodeSearch').value='';renderEpisodes();});
  $('archiveGroupSelect').addEventListener('change',(event)=>{appState.groupFilter=event.target.value;appState.collectionFilter='all';appState.episodeRenderLimit=40;renderGroupFilters();renderTagPicker('episodes');persistFilters();renderEpisodes();});
  $('openEpisodeFilters').addEventListener('click',()=>{$('episodeFiltersDialog').querySelector('.dialog-body').scrollTop=0;openDialog('episodeFiltersDialog');});
  $('resetAdvancedFilters').addEventListener('click',resetAdvancedEpisodeFilters);
  $('episodeFiltersDialog').addEventListener('cancel',(event)=>{event.preventDefault();closeDialog('episodeFiltersDialog');});
  $('statusFilters').addEventListener('click',(event)=>{const button=event.target.closest('[data-filter]');if(!button)return;appState.filter=button.dataset.filter;appState.episodeRenderLimit=40;persistFilters();renderEpisodes();});
  for(const [id,key] of [['availabilityFilter','availabilityFilter'],['collectionFilter','collectionFilter'],['authorFilter','authorFilter'],['eraFilter','eraFilter'],['yearFilter','yearFilter'],['episodeSort','sort']])$(id).addEventListener('change',(event)=>{appState[key]=event.target.value;appState.episodeRenderLimit=40;persistFilters();renderEpisodes();});
  $('loadMoreEpisodes').addEventListener('click',()=>appendMoreEpisodes(40));
  $('rankingMode').addEventListener('click',(event)=>{const button=event.target.closest('[data-ranking]');if(!button)return;appState.ranking=button.dataset.ranking;renderRanking();});
  $('newPlaylistButton').addEventListener('click',()=>openPlaylistEditor());
  $('playlistEditorForm').addEventListener('submit',async(event)=>{
    event.preventDefault();
    const id=$('playlistEditorId').value;
    const seedNr=Number($('playlistEditorSeedNr').value);
    const name=$('playlistName').value;
    const description=$('playlistDescription').value;
    const shown=playlistEditorView;
    let playlist;
    try{
      ({result:playlist}=await commitPersonalAction(user=>{
        user.settings.playlistTab='mine';
        if(!id)return createPlaylistInUser(user,{name,description,episodeNrs:seedNr?[seedNr]:[]});
        const patch={};
        if(name!==shown.name)patch.name=name;
        if(description!==shown.description)patch.description=description;
        return editPlaylistInUser(user,id,patch,shown);
      },{expectedEpoch:shown.epoch,capture:false}));
    }catch(error){toast(error.message||'Die Playlist wurde nicht gespeichert.','warning');return;}
    appState.playlistTab='mine';
    appState.playlistSearch='';
    closeDialog('playlistEditorDialog');
    if($('episodeDialog')?.open) closeDialog('episodeDialog');
    renderPlaylists();
    renderPlaylistDetail(playlist.id);
    toast(id?'Playlist aktualisiert.':'Playlist erstellt. Du kannst jetzt direkt Folgen hinzufügen.');
  });
  $('profileNameInput').addEventListener('input',updateProfileEditorPreview); $('tutorialContent').addEventListener('input',(event)=>{if(event.target.id!=='tutorialProfileName')return;const preview=$('tutorialInitialsPreview');if(!preview)return;const initials=profileInitials(event.target.value);preview.textContent=initials||'?';preview.classList.toggle('empty',!initials);});
  $('profileEditorForm').addEventListener('submit',async(event)=>{
    event.preventDefault();const favorites=['profileFavorite1','profileFavorite2','profileFavorite3'].map(id=>Number($(id).value)||0);
    if(new Set(favorites.filter(Boolean)).size!==favorites.filter(Boolean).length){toast('Bitte wähle jede Lieblingsfolge nur einmal.','warning');return;}
    const name=cleanProfileName($('profileNameInput').value);
    try{
      const before=favoriteEditorBaseline;
      await commitUserChange(user=>{
        user.settings.profileFavoriteNrs=mergeFavoriteSlots(before.slots,favorites,user.settings.profileFavoriteNrs||[]);
        if(name!==before.name){
          if(user.settings.profileName!==before.name&&user.settings.profileName!==name)
            throw conflictError('Der Profilname wurde in einem anderen Tab geändert. Bitte öffne das Profil erneut.');
          user.settings.profileName=name;
        }
        user.settings.profileSetupSeen=true;
        return user;
      },{expectedEpoch:before.epoch});
    }
    catch(error){toast(error.message||'Profil konnte nicht gespeichert werden.','error');return;}
    closeDialog('profileEditorDialog');renderProfile();toast('Dein Profil wurde gespeichert.');
  });
  $('profileEditorSkip').addEventListener('click',()=>{appState.user.settings.profileSetupSeen=true;saveUser();closeDialog('profileEditorDialog');renderProfile();});
  $('createSmartPlaylist').addEventListener('click',async()=>{await createSmartPlaylistPreview();});
  window.addEventListener('popstate',()=>{const episode=episodeFromHash();if(episode){if(!history.state?.fkDetail)navigate('episodes',{updateUrl:false});renderEpisodeDetail(episode.nr,{fromHistory:true});return;}if($('episodeDialog')?.open){const index=dialogStack.lastIndexOf('episodeDialog');for(const id of dialogStack.slice(index+1).reverse())closeDialog(id,{fromHistory:true});closeDialog('episodeDialog',{fromHistory:true});}const page=location.hash.slice(1);navigate(['episodes','ranking','playlists','settings'].includes(page)?page:'home',{updateUrl:false});});
  $('episodeDialogBody').addEventListener('scroll',()=>{const heading=$('episodeHeading'),episode=getEpisode(appState.detailNr);if(heading&&episode)heading.textContent=$('episodeDialogBody').scrollTop>100?episode.titel:'Folgendetails';},{passive:true});
  $('clearQueue').addEventListener('click',async()=>{
    const shown=queueView;
    if(!shown.items.length||!await confirmAction({title:'Warteschlange leeren?',text:'Bewertungen und Playlists bleiben erhalten.',accept:'Leeren'}))return;
    await changeVisibleList(user=>{
      if(!user.settings.queue.length)return false;
      if(JSON.stringify(user.settings.queue)!==JSON.stringify(shown.items))
        throw conflictError('Die Warteschlange wurde geändert. Bitte prüfe sie vor dem Leeren erneut.');
      user.settings.queue=[];
      return true;
    },{epoch:shown.epoch});
  });
  $('episodeDialogBody').addEventListener('input',(event)=>{if(event.target.id!=='episodeNote')return;const nr=appState.detailNr,value=event.target.value,field=event.target,state=$('noteSaveState');const baseNote=field.dataset.previousNote??field.defaultValue;field.dataset.previousNote=value;if(state){state.classList.remove('fk-note-saved');state.textContent='Speichert …';}setNote(nr,value,{baseNote,expectedEpoch:renderedEpoch(field)}).then(()=>{if(field.isConnected&&field.value===value&&appState.detailNr===nr&&state){state.textContent='Gespeichert';state.classList.add('fk-note-saved');const area=$('noteConflictArea');if(area)area.innerHTML=noteConflictHtml(nr);}},()=>{if(field.isConnected&&state)state.textContent='Nicht gespeichert – bitte erneut versuchen';});});
  $('playlistDialogBody').addEventListener('input',(event)=>{
    if(event.target.id!=='playlistEpisodeSearch') return;
    appState.playlistSearch=event.target.value;
    renderPlaylistSearchResults(appState.currentPlaylistId);
  });
  $('episodeDialogBody').addEventListener('change',async(event)=>{
    const box=event.target.closest('[data-playlist-check]');
    if(!box)return;
    const nr=Number(box.dataset.nr);
    await changePlaylistMember(box.dataset.playlistCheck,nr,box.checked,{epoch:renderedEpoch(box),detailNr:nr});
  });
  const provideBackup=async()=>{
    try{
      if(!await exportBackup())return;
      renderHome();renderSettings();toast('Backup wurde bereitgestellt.');
    }catch(error){toast(error.name==='ConflictError'?error.message:'Backup konnte nicht erstellt werden. Dein gespeicherter Stand bleibt erhalten.','error');}
  };
  $('exportBackup').addEventListener('click',provideBackup);
  $('backupNow').addEventListener('click',provideBackup);
  $('dismissBackupReminder').addEventListener('click',()=>{appState.user.settings.backupReminderDismissedAt=nowIso();saveUser();renderHome();}); $('importBackup').addEventListener('click',()=>$('backupFile').click()); $('backupFile').addEventListener('change',async(event)=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;try{renderImportPreview(parseBackupText(await file.text()));}catch(error){toast(error.message,'error');}});
  $('refreshMetadata').addEventListener('click',async()=>{const button=$('refreshMetadata');button.disabled=true;try{await refreshPublishedCatalog();const [result,rockyResult]=await Promise.all([refreshMetadata({force:true}),refreshRockyRankings().catch((error)=>{console.warn('Rocky-Beach-Daten konnten nicht aktualisiert werden.',error);return{updated:false,count:0};})]);populateSelects();renderAll();toast(result.updated||rockyResult.updated?'Folgenwissen wurde aktualisiert.':'Folgenwissen ist aktuell.');}catch(error){toast(`Aktualisierung fehlgeschlagen: ${error.message}`,'error');}finally{button.disabled=false;}});
  $('resetCatalog').addEventListener('click',async()=>{
    if(!await confirmAction({title:'Katalog-Cache zurücksetzen?',text:'Persönliche Daten bleiben erhalten. Folgenwissen und Cover werden anschließend sofort erneut geladen.',accept:'Katalog neu laden',danger:false})) return;
    const button=$('resetCatalog'); button.disabled=true;
    try {
      await clearCatalogCache();
      let metadataLoaded=false;
      try {
        const result=await refreshMetadata({force:true});
        metadataLoaded=Boolean(result.updated||result.count);
      } catch(error) {
        console.warn('Folgenwissen konnte nach dem Katalog-Reload nicht sofort geladen werden.',error);
      }
      try { await refreshRockyRankings(); } catch(error) { console.warn('Rocky-Beach-Daten konnten nach dem Katalog-Reload nicht sofort geladen werden.',error); }
      populateSelects(); renderAll();
      toast(metadataLoaded?'Katalog, Folgenwissen und Cover wurden neu geladen.':'Katalog wurde neu geladen. Cover konnten gerade nicht online aktualisiert werden.',metadataLoaded?'info':'warning');
    } finally {
      button.disabled=false;
    }
  });
  $('restoreRecommendations').addEventListener('click',async()=>{
    const revision=user=>JSON.stringify([user.settings.hiddenRecommendations,user.settings.snoozedRecommendations]);
    const expected=revision(appState.user),epoch=userWriteEpoch();
    if(expected==='[[],{}]'||!await confirmAction({title:'Ausgeblendete Empfehlungen zurücksetzen?',text:'Ausgeblendete und zurückgestellte Folgen können danach wieder empfohlen werden.',accept:'Zurücksetzen'}))return;
    await changeVisibleList(user=>{
      if(revision(user)!==expected)throw conflictError('Die ausgeblendeten Empfehlungen wurden geändert. Bitte bestätige erneut.');
      user.settings.hiddenRecommendations=[];
      user.settings.snoozedRecommendations={};
      return true;
    },{epoch,message:'Ausgeblendete Empfehlungen wurden zurückgesetzt.'});
  });
  const revealDeveloperSettings=()=>{
    $('developerSettings').classList.remove('hidden');
    $('developerSettings').scrollIntoView({behavior:'smooth',block:'center'});
    toast('Versteckte Archivprüfung freigeschaltet.');
  };
  const countSecretTap=()=>{
    /* DEBUG-ENTRY DEAKTIVIERT (v1.5.9)

       Der frühere 7-Tap-Einstieg bleibt bewusst im Quellcode erhalten,
       wird aber nicht mehr ausgeführt:

       settingsSecretTapCount+=1;
       clearTimeout(settingsSecretTimer);
       settingsSecretTimer=setTimeout(()=>{settingsSecretTapCount=0;},3200);
       if(settingsSecretTapCount>=7){settingsSecretTapCount=0;revealDeveloperSettings();}

       Für spätere interne Tests kann dieser Block einfach wieder aktiviert werden.
    */
  };
  $('aboutCard').addEventListener('click',countSecretTap);
  $('aboutCard').addEventListener('keydown',(event)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();countSecretTap();}});
  $('openArchiveDebug').addEventListener('click',()=>{
    $('archiveDebugPassword').value='';
    $('archiveDebugError').classList.add('hidden');
    $('archiveDebugActions').classList.add('hidden');
    openDialog('archiveDebugDialog');
  });
  $('archiveDebugForm').addEventListener('submit',(event)=>{
    event.preventDefault();
    const valid=$('archiveDebugPassword').value.trim().toLocaleUpperCase('de-DE')===ARCHIVE_DEBUG_PASSWORD;
    $('archiveDebugError').classList.toggle('hidden',valid);
    $('archiveDebugActions').classList.toggle('hidden',!valid);
    if(valid) toast('Archivprüfung entsperrt.');
  });
  $('runArchiveDebug').addEventListener('click',()=>{
    beginArchiveDebugSession();
    document.body.classList.add('archive-debug-active');
    closeDialog('archiveDebugDialog');
    renderAll();
    showArchiveCelebration({debug:true});
  });
  $('previewArchiveProfile').addEventListener('click',()=>{
    beginArchiveDebugSession();
    document.body.classList.add('archive-debug-active');
    closeDialog('archiveDebugDialog');
    renderAll();
    renderProfile();
  });
  $('stopArchiveDebug').addEventListener('click',()=>{
    endArchiveDebugSession();
    document.body.classList.remove('archive-debug-active');
    $('developerSettings').classList.add('hidden');
    settingsSecretTapCount=0;
    clearTimeout(settingsSecretTimer);
    closeDialog('archiveDebugDialog');
    setStoredFilters();
    populateSelects();
    renderAll();
    toast('Debug-Vorschau beendet. Alle Teständerungen wurden verworfen.');
  });
  const downloadOlderBackup=(data,kind,filename)=>downloadBlob(new Blob([JSON.stringify({app:'die-fallkartei',version:data.version,exportedAt:nowIso(),recovery:{kind},data},null,2)],{type:'application/json'}),filename);
  $('exportLegacyData').addEventListener('click',async()=>{
    try{
      if(!await confirmAction({title:'Älteren Stand exportieren?',text:'Dies ist nur der zuletzt gespeicherte Stand alter App-Versionen. Alte Tabs können sich gegenseitig überschreiben. Schließe ältere Tabs nach jeweils eigener Sicherung. Der aktuelle Stand bleibt unverändert.',accept:'Exportieren'}))return;
      const data=await recoverLegacyData();
      if(!data){toast('Kein älterer Stand vorhanden.','warning');return;}
      downloadOlderBackup(data,'legacy','fallkartei-alter-stand.json');
      toast('Alter Stand exportiert. Prüfe ihn vor einem Import.');
    }catch(error){toast(error.message||'Alter Stand konnte nicht exportiert werden.','error');}
  });
  $('exportRecoveryData').addEventListener('click',async()=>{
    try{
      const data=await recoverPersonalData();
      if(!data){toast('Keine lokale Sicherung vorhanden.','warning');return;}
      downloadOlderBackup(data,'previous','fallkartei-wiederherstellung.json');
      toast('Lokale Wiederherstellungskopie exportiert.');
    }catch(error){toast(error.message||'Die Wiederherstellungskopie konnte nicht exportiert werden.','error');}
  });
  $('clearRecoveryData').addEventListener('click',async()=>{
    const epoch=userWriteEpoch();
    if(!await confirmAction({title:'Lokale Sicherungen löschen?',text:'Dein aktuelles Profil bleibt erhalten. Die internen Wiederherstellungskopien werden entfernt.',accept:'Sicherungen löschen'}))return;
    try{await clearRecoveryData(epoch);toast('Lokale Sicherungen gelöscht.');}
    catch(error){toast(error.message||'Die Sicherungen wurden nicht gelöscht.','warning');}
  });
  $('resetPersonalData').addEventListener('click',async()=>{
    const expected=personalDataRevision(),expectedEpoch=userWriteEpoch();
    if(!await confirmAction({title:'Alle persönlichen Daten löschen?',text:'Hörstatus, Bewertungen, Notizen, Playlists, Verlauf und Einstellungen werden aus deinem aktuellen Profil entfernt. Eine lokale Sicherung bleibt bis zu ihrer Löschung in den Einstellungen erhalten.',accept:'Alles löschen'}))return;
    try{
      await commitUserChange(current=>{
        if(personalDataRevision(current)!==expected)
          throw conflictError('Deine Daten wurden inzwischen geändert. Bitte prüfe den aktuellen Stand vor dem Zurücksetzen.');
        return emptyPersonalData();
      },{replace:true,expectedEpoch});
    }catch(error){toast(error.name==='ConflictError'?error.message:'Zurücksetzen abgebrochen. Dein bisheriger Stand bleibt erhalten.','error');return;}
    resetRuntimeState();setStoredFilters();populateSelects();renderAll();navigate('home',{restore:false});toast('Persönliche Daten wurden gelöscht.');
  });
  $('startTutorial').addEventListener('click',()=>renderTutorial(0)); $('openHelp').addEventListener('click',()=>openDialog('helpDialog')); $('openWhatsNew').addEventListener('click',()=>showWhatsNew({markSeen:false,allowPrevious:true})); $('openProjectFeedback').addEventListener('click',()=>window.open('https://github.com/LetsMAgic/fallkartei/issues/new','_blank','noopener,noreferrer')); $('openFaq').addEventListener('click',()=>openProjectPage('FAQ.md')); $('openImprint').addEventListener('click',()=>openDialog('imprintDialog')); $('openPrivacy').addEventListener('click',()=>openDialog('privacyDialog')); $('openAttributions').addEventListener('click',()=>openProjectPage('ATTRIBUTIONS.md')); $('copyDiagnostics').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(diagnosticsText());toast('Diagnose kopiert.');}catch{toast('Kopieren nicht möglich.','error');}}); $('validateCatalog').addEventListener('click',()=>{const result=catalogValidation();if(result.ok)toast(`Katalogprüfung erfolgreich: ${result.count} Folgen.`);else{console.table(result.issues.map((issue)=>({issue})));toast(`${result.issues.length} Kataloghinweise gefunden.`,'warning');}});
  $('reducedMotion').addEventListener('change',event=>{appState.user.settings.reducedMotion=event.target.checked;saveUser();renderSettings();});
  $('preferredServiceOnly').addEventListener('change',event=>{appState.user.settings.preferredServiceOnly=event.target.checked;saveUser();renderSettings();});
  $('streamingServiceSelect').addEventListener('change',(event)=>{appState.user.settings.preferredService=event.target.value;saveUser();renderSettings();renderHome();if(appState.detailNr&&$('episodeDialog').open)renderEpisodeDetail(appState.detailNr,{preserveScroll:true});}); document.addEventListener('click',(event)=>{const button=event.target.closest('[data-episode-view]');if(!button)return;appState.user.settings.episodeView=button.dataset.episodeView;saveUser();renderEpisodes();renderSettings();});
  document.addEventListener('load',(event)=>{const image=event.target;if(image?.matches?.('[data-cover-image]')){image.classList.add('fk-cover-ready');markArchiveCoverLoaded(image);updateDetailGlow(image);markReleaseCoverReady(image);}},true);
  document.addEventListener('error',(event)=>{const image=event.target;if(image?.matches?.('[data-cover-image]'))void recoverCover(image);},true);
  $('confirmCancel').addEventListener('click',()=>{closeDialog('confirmDialog');confirmResolver?.(false);confirmResolver=null;}); $('confirmAccept').addEventListener('click',()=>{closeDialog('confirmDialog');confirmResolver?.(true);confirmResolver=null;}); $('confirmDialog').addEventListener('cancel',(event)=>{event.preventDefault();closeDialog('confirmDialog');confirmResolver?.(false);confirmResolver=null;}); $('applyUpdate').addEventListener('click',applyPendingUpdate);
}
function syncAppViewportHeight() {
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  document.documentElement.classList.toggle('fk-ios',isIOS);
  const isIOSStandalone =
    window.navigator.standalone === true ||
    (isIOS && Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches));
  // In iOS-Standalone kann 100dvh kleiner als die tatsächlich gerenderte
  // Edge-to-Edge-Fläche sein. screen.height liefert dort die volle
  // CSS-Bildschirmhöhe inklusive der Edge-to-Edge-Fläche.
  // Auf Android und im regulären Browser ist window.innerHeight maßgeblich,
  // da screen.height dort die Android-Systemleisten (Status- und Gestenleiste)
  // mitzählt und die App-Shell sonst über den sichtbaren Viewport hinaus nach unten
  // verschoben wird (wodurch die Bottom-Navigation abgeschnitten/unsichtbar wird).
  const screenHeight = Number(window.screen?.height) || 0;
  const innerHeight = Number(window.innerHeight) || 0;
  const height = isIOSStandalone && screenHeight > innerHeight
    ? screenHeight
    : (innerHeight || screenHeight);
  if (height > 0) {
    document.documentElement.style.setProperty('--fallkartei-app-height', `${Math.round(height)}px`);
  }
}
function setupAppViewportHeight() {
  syncAppViewportHeight();
  let timer=null;
  const schedule=()=>{
    clearTimeout(timer);
    timer=setTimeout(syncAppViewportHeight,80);
  };
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('orientationchange',schedule,{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible') schedule();
  });
}
const UPDATE_RELOAD_GUARD_KEY='fallkartei_update_reload_guard_v1';
const UPDATE_CHECK_KEY='fallkartei_update_check_v1';
function updateReloadAllowed(){const now=Date.now();try{const last=Number(sessionStorage.getItem(UPDATE_RELOAD_GUARD_KEY)||0);if(last&&now-last<20000)return false;sessionStorage.setItem(UPDATE_RELOAD_GUARD_KEY,String(now));}catch{}return true;}
function resetUpdateButton(){const button=$('applyUpdate');if(!button)return;button.disabled=false;button.textContent='Jetzt aktualisieren';}
async function applyPendingUpdate(){try{await flushUser();}catch(error){toast('Bitte sichere deine Daten, bevor du aktualisierst.','error');return;}if(!pendingWorker){toast('Das Update ist noch nicht bereit. Versuche es später erneut.','warning');return;}updateRequested=true;const button=$('applyUpdate');if(button){button.disabled=true;button.textContent='Aktualisiere …';}clearTimeout(updateRequestTimer);updateRequestTimer=setTimeout(()=>{if(reloadingForUpdate)return;updateRequested=false;resetUpdateButton();toast('Das Update konnte nicht automatisch abgeschlossen werden. Die aktuelle Version kann weiterhin verwendet werden.','warning');},10000);try{pendingWorker.postMessage({type:'SKIP_WAITING'});}catch{clearTimeout(updateRequestTimer);updateRequested=false;resetUpdateButton();toast('Das Update konnte nicht gestartet werden. Die aktuelle Version kann weiterhin verwendet werden.','warning');}}
function shouldCheckServiceWorkerUpdate(){const now=Date.now();try{const last=Number(localStorage.getItem(UPDATE_CHECK_KEY)||0);if(last&&now-last<5*60*1000)return false;localStorage.setItem(UPDATE_CHECK_KEY,String(now));}catch{}return true;}
function registerServiceWorker() {
  if(!('serviceWorker'in navigator))return;
  let previousController=navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{const hadController=Boolean(previousController);previousController=navigator.serviceWorker.controller;if(!hadController&&!updateRequested)return;if(!updateRequested){pendingWorker=null;$('updateBanner')?.classList.add('hidden');if(!updateReloadAllowed())return;flushUser().then(()=>location.reload()).catch(()=>toast('Neue Version bereit. Bitte sichere deine Daten und lade neu.','warning'));return;}if(reloadingForUpdate)return;if(!updateReloadAllowed()){clearTimeout(updateRequestTimer);updateRequested=false;pendingWorker=null;$('updateBanner')?.classList.add('hidden');resetUpdateButton();toast('Das Update konnte nicht automatisch abgeschlossen werden. Die aktuelle Version kann weiterhin verwendet werden.','warning');return;}clearTimeout(updateRequestTimer);reloadingForUpdate=true;location.reload();});
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then((registration)=>{const show=(worker)=>{if(!worker)return;pendingWorker=worker;resetUpdateButton();$('updateBanner').classList.remove('hidden');};if(registration.waiting)show(registration.waiting);registration.addEventListener('updatefound',()=>{const worker=registration.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)show(worker);});});if(shouldCheckServiceWorkerUpdate())registration.update().catch((error)=>console.warn('Updateprüfung konnte nicht abgeschlossen werden.',error));}).catch((error)=>console.warn('Service Worker konnte nicht registriert werden.',error));
}
function renderAll(){renderHome();renderEpisodes();renderRanking();renderPlaylists();renderSettings();}
export async function startApp() {
  setupAppViewportHeight();
  $('loadingText').textContent='Lade Folgenkatalog …';await loadCatalog();$('loadingText').textContent='Lade persönliche Daten …';await loadUser();applyAppearance();
  const shouldShowWhatsNew=Boolean(
    appState.user?.settings?.lastVersionSeen
    &&appState.user.settings.lastVersionSeen!==APP_VERSION
    &&RELEASE_NOTES[APP_VERSION]
  );
  const storageWarning=$('storageWarning');
  const savingStatus=$('savingStatus');
  let savingTimer,lockedWhileSaving=[],saving=false;
  document.addEventListener('cancel',event=>{if(saving)event.preventDefault();},true);
  window.addEventListener('fallkartei-atomic-busy',event=>{
    saving=Boolean(event.detail);
    if(saving){
      const dialog=topOpenDialog();
      (dialog||document.body).append(savingStatus);
      savingStatus.classList.toggle('in-dialog',Boolean(dialog));
      lockedWhileSaving=[$('app'),$('toast'),...$$('dialog').filter(item=>item!==dialog),...[...(dialog?.children||[])].filter(item=>item!==savingStatus&&item!==$('toast'))].filter(item=>!item.inert);
      for(const item of lockedWhileSaving)item.inert=true;
      $('app').setAttribute('aria-busy','true');
      savingTimer=setTimeout(()=>{savingStatus.textContent='Wird gespeichert … Weitere Eingaben sind kurz gesperrt.';},180);
      return;
    }
    clearTimeout(savingTimer);
    savingStatus.textContent='';
    document.body.append(savingStatus);
    $('app').removeAttribute('aria-busy');
    for(const item of lockedWhileSaving)item.inert=false;
    lockedWhileSaving=[];
  });
  window.addEventListener('beforeunload',event=>{if(hasVolatileRecovery()){event.preventDefault();event.returnValue='';}});
  function showStorageWarning(detail){const epochError=detail?.message?.includes('anderen Tab ersetzt');const message=detail?.name==='ConflictError'?detail.message:detail?.atomic?'Der Vorgang wurde abgebrochen. Dein bisheriger Datenstand bleibt erhalten. Wiederhole die ursprüngliche Aktion nur bei Bedarf.':detail?.volatile?'Nicht gespeichert: Auch die lokale Sicherung ist fehlgeschlagen. Nicht neu laden! Erstelle jetzt ein Notfall-Backup oder versuche es erneut.':epochError?'Dein Profil wurde in einem anderen Tab ersetzt. Lade neu, bevor du weiterarbeitest.':detail?.name==='QuotaExceededError'?'Nicht gespeichert: Der Browserspeicher ist voll. Sichere deinen Stand und gib Speicher frei.':'Änderungen konnten nicht gespeichert werden. Versuche es erneut oder sichere deinen aktuellen Stand.';
    $('storageWarningMessage').textContent=message;storageWarning.classList.remove('hidden');toast(message,'error',{label:'Notfall-Backup',run:()=>emergencyBackup()});}
  let emergencyExportBusy=false;
  async function emergencyBackup(){
    if(emergencyExportBusy)return;
    emergencyExportBusy=true;
    try{
      const snapshots=await emergencyExportSnapshots();
      const names={saved:'gespeichert',residual:'restentwurf-pruefen',raw:'alte-rohkopie-pruefen',memory:'arbeitsspeicher-pruefen'};
      const labels={saved:'Gespeicherter Stand',residual:'Restentwurf – prüfen',raw:'Alte Rohkopie – prüfen',memory:'Arbeitsspeicher-Kopie – prüfen'};
      const notices={saved:'Aktuell gespeicherter Stand.',residual:'Nur noch offene Entwurfsfelder auf dem aktuell gespeicherten Stand. Enthält möglicherweise Konflikte; vor Import prüfen.',raw:'Älterer Rohentwurf; kann bereits übernommene oder später geänderte Werte enthalten. Nicht ungeprüft importieren.',memory:'Arbeitsspeicher-Kopie; nicht als aktuell gespeicherter Stand verifiziert.'};
      const list=$('emergencyExportFiles');list.replaceChildren();
      for(const [index,snapshot] of snapshots.entries()){
        const {kind,sourceKey}=snapshot;
        const item=document.createElement('section');item.className='fk-emergency-file';
        const text=document.createElement('p');text.textContent=notices[kind];text.className='muted';
        const button=document.createElement('button');button.type='button';button.className='button '+(kind==='saved'?'primary':'secondary')+' full';button.dataset.recoveryDownload=kind;
        button.textContent=labels[kind]+' sichern';
        button.addEventListener('click',async()=>{
          if(emergencyExportBusy)return;
          emergencyExportBusy=true;button.disabled=true;
          let refresh=false;
          try{
            const latest=await emergencyExportSnapshots();
            const selected=latest.find(x=>x.kind===kind&&x.sourceKey===sourceKey);
            if(!selected){
              refresh=true;
              toast('Die verfügbaren Sicherungen haben sich geändert. Bitte wähle erneut.','warning');
              return;
            }
            downloadBlob(new Blob([JSON.stringify({app:'die-fallkartei',version:APP_VERSION,exportedAt:nowIso(),recovery:{kind,notice:notices[kind],fields:selected.fields||[]},data:selected.data},null,2)],{type:'application/json'}),'fallkartei-notfall-'+names[kind]+'-'+(index+1)+'.json');
          }catch(error){toast('Notfall-Export fehlgeschlagen: '+(error.message||'Unbekannter Fehler'),'error');}
          finally{emergencyExportBusy=false;button.disabled=false;if(refresh&&$('emergencyExportDialog').open)await emergencyBackup();}
        });
        item.append(button,text);list.append(item);
      }
      openDialog('emergencyExportDialog');
    }catch(error){toast('Notfall-Export fehlgeschlagen: '+(error.message||'Unbekannter Fehler'),'error');}
    finally{emergencyExportBusy=false;}
  }
  $('emergencyExportDialog').addEventListener('close',()=>$('emergencyExportFiles').replaceChildren());
  window.addEventListener('fallkartei-storage-error',e=>showStorageWarning(e.detail));
  if(pendingRecovery().length){$('storageWarningMessage').textContent='Es gibt ungesicherte Änderungen aus einer früheren Sitzung. Du kannst sie erneut speichern oder als Notfall-Backup sichern.';storageWarning.classList.remove('hidden');}
  const recoveryLabels={rating:'Bewertung',note:'Notiz',heard:'Hörstatus',heardAt:'Letzter Hörtermin',listenCount:'Anzahl Hörvorgänge',history:'Hörverlauf',playlists:'Playlists',episodeNrs:'Folgen',pinned:'Anheftungen',queue:'Warteschlange',profileFavoriteNrs:'Lieblingsfolgen',preferredService:'Streamingdienst',profileName:'Profilname',settings:'Einstellungen',name:'Name',description:'Beschreibung',nr:'Folge',at:'Zeitpunkt',id:'Kennung',updatedAt:'Geändert am',createdAt:'Erstellt am',generated:'Automatisch erstellt',noteConflicts:'Notizfassungen',episodeView:'Katalogansicht',filters:'Filter'};
  const recoveryLabel=path=>{const parts=path.split('.');if(parts[0]==='episodes'){const nr=parts[1],ep=getEpisode(Number(nr));return 'Folge '+nr+(ep?' – '+ep.titel:'')+' · '+(parts[2]?recoveryLabels[parts[2]]||parts[2]:'Folgenstand');}return parts.map(p=>recoveryLabels[p]||p).join(' · ');};
  const recoveryValue=(value,path)=>{
    const field=path.split('.').pop();
    if(field==='rating')return ({super:'Super',plus:'Plus',neutral:'Neutral',minus:'Minus'})[value]||'Keine Bewertung';
    if(value===undefined||value===null||value==='')return 'Leer / nicht vorhanden';
    if(typeof value==='boolean')return value?'Ja':'Nein';
    if((field==='at'||field==='heardAt'||field==='updatedAt'||field==='createdAt')&&!Number.isNaN(Date.parse(value)))return new Date(value).toLocaleString('de-DE')+' ('+value+')';
    if(Array.isArray(value)){
      if(!value.length)return 'Leer';
      return value.map((v,i)=>{if(field==='history'&&v&&typeof v==='object')return 'Folge '+v.nr+' · '+recoveryValue(v.at,'at')+' · Kennung '+v.id;
        if(field==='playlists'&&v&&typeof v==='object')return (i+1)+'. Playlist\n'+recoveryValue(v,path+'.Eintrag');
        return (i+1)+'. '+recoveryValue(v,path+'.Eintrag');}).join('\n');
    }
    if(typeof value==='object')return Object.entries(value).map(([k,v])=>(recoveryLabels[k]||k)+': '+recoveryValue(v,path+'.'+k)).join('\n');
    return String(value);
  };
  $('retryStorage').addEventListener('click',async()=>{
    const button=$('retryStorage');if(button.disabled)return;button.disabled=true;
    try{
      const hadDrafts=pendingRecovery().length>0;await retryPendingRecovery();
      storageWarning.classList.add('hidden');renderAll();toast(hadDrafts?'Änderungen gespeichert.':'Keine ausstehenden Entwürfe.');
    }catch(error){
      if(error?.name==='RecoveryConflictError'){
        renderAll();
        const conflicts=error.conflicts.slice().sort((a,b)=>Number(b.path.endsWith('.rating'))-Number(a.path.endsWith('.rating')));
        const lines=conflicts.map((x,i)=>(i+1)+'. '+recoveryLabel(x.path)+(x.dependent?' (abhängige Änderung)':'')+'\nGespeichert: '+recoveryValue(x.current,x.path)+'\nEntwurf: '+recoveryValue(x.draft,x.path));
        const restored=error.restored?error.restored+' konfliktfreie Änderungsfelder wurden bereits gespeichert.\n':'';
        const discard=await confirmAction({title:'Neuere Änderungen vorhanden',text:restored+'Dein aktueller Stand bleibt geschützt. Dieser verbleibende Entwurf enthält '+conflicts.length+' Änderungsfelder. Beim Verwerfen werden ausschließlich die nachfolgend vollständig aufgeführten Entwurfsänderungen entfernt, nicht die gespeicherten Werte.\n\n'+lines.join('\n\n')+'\n\n'+(error.remainingDrafts>1?'Weitere Entwürfe bleiben separat erhalten.\n':'')+'Abbrechen behält den Restentwurf für ein Notfall-Backup oder eine spätere Prüfung.',accept:'Restentwurf verwerfen',eyebrow:'Wiederherstellung'});
        if(discard&&await discardRecoveryDraft(error.draft)){if(!pendingRecovery().length)storageWarning.classList.add('hidden');toast('Gespeicherte Änderungen bleiben erhalten. Restentwurf verworfen.');}
        else{$('storageWarningMessage').textContent='Der verbleibende Entwurf wurde nicht übernommen. Gespeicherte und bereits wiederhergestellte Änderungen bleiben erhalten. Der Notfall-Export unterscheidet den gespeicherten Stand von prüfpflichtigen Entwürfen.';storageWarning.classList.remove('hidden');}
      }else showStorageWarning({name:error?.name,message:error?.message||'Speicherung abgebrochen.'});
    }finally{button.disabled=false;}
  });
  $('emergencyBackup').addEventListener('click',emergencyBackup);
  window.addEventListener('fallkartei-user-synced',()=>{renderProfileProgress();if($('episodeDialog')?.open&&$('noteConflictArea'))$('noteConflictArea').innerHTML=noteConflictHtml(appState.detailNr);if(!document.querySelector('dialog[open]'))renderAll();else externalRefreshPending=true;});
  setStoredFilters();appState.playlistTab=appState.user.settings.playlistTab||'essentials';populateSelects();bindStaticEvents();setupSheetInteractions();renderAll();
  const deepEpisode=episodeFromHash();
  const hash=location.hash.slice(1);
  navigate(deepEpisode?'episodes':['episodes','ranking','playlists','settings'].includes(hash)?hash:'home',{restore:false,updateUrl:!deepEpisode});
  if(deepEpisode) requestAnimationFrame(()=>renderEpisodeDetail(deepEpisode.nr,{fromHistory:true}));
  $('loadingScreen').classList.add('hidden');setTimeout(()=>$('loadingScreen')?.remove(),500);
  achievementChecksEnabled=true;scheduleArchiveAchievementCheck();
  const installedMode=window.FallkarteiInstallGuide?.isStandalone?.()??window.matchMedia?.('(display-mode: standalone)')?.matches??window.navigator.standalone===true;
  if(installedMode&&!appState.user.settings.tutorialCompleted){
    setTimeout(()=>renderTutorial(0),350);
  } else if(shouldShowWhatsNew&&!deepEpisode){
    // Neue Installationen besitzen bereits lastVersionSeen === APP_VERSION.
    // Ein automatischer Hinweis erscheint nur für Versionen mit eigenem RELEASE_NOTES-Eintrag.
    setTimeout(()=>showWhatsNew({markSeen:true,version:APP_VERSION}),420);
  }
  refreshRockyRankings().then((result)=>{if(result.updated)renderAll();}).catch((error)=>console.warn('Rocky-Beach-Daten konnten nicht geladen werden; lokaler Datenstand bleibt aktiv.',error));
  refreshMetadata().then((result)=>{if(result.updated){populateSelects();renderAll();}}).catch((error)=>console.warn('Metadaten konnten nicht aktualisiert werden.',error));registerServiceWorker();
  let checkingPublic=false,lastPublicCheck=Date.now();
  const checkPublic=async(force=false)=>{
    if(checkingPublic||document.visibilityState!=='visible'||document.querySelector('dialog[open]')||(!force&&Date.now()-lastPublicCheck<5*60*1000))return;
    checkingPublic=true;lastPublicCheck=Date.now();
    try{
      if((await refreshPublishedCatalog()).updated){
        populateSelects();renderAll();
        await Promise.allSettled([refreshMetadata({force:true}),refreshRockyRankings()]);
        populateSelects();renderAll();
      }
    }catch(error){console.warn('Öffentlicher Katalog konnte nicht aktualisiert werden.',error);}
    finally{checkingPublic=false;}
  };
  window.addEventListener('online',()=>checkPublic(true));
  document.addEventListener('visibilitychange',()=>checkPublic());
  setInterval(()=>checkPublic(),30*60*1000);
}
