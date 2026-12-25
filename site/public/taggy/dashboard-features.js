// Menu groups, search inside settings, and the Features, Moderation and Community pages.
// Runs after dashboard.js and shares its helpers.

// --- menu ---
const NAV_GROUPS=[['',['home','features']],['Safety',['security','verification','moderation','logs']],['Community',['channels','tickets','roles','community','giveaways']],['Posting',['embeds','chat','tools']],['Games',['fishing','washing']],['Only you',['profile','partners','dms']]];
const toolOrder=()=>NAV_GROUPS.flatMap(([,tabs])=>tabs);
{
 const nav=document.querySelector('.console-tabs');
 for(const [name,tabs]of NAV_GROUPS){
  const group=textElement('div','','nav-group');group.dataset.name=name;
  if(name){const title=textElement('p',name,'nav-title');title.id='nav-'+tabs[0];group.setAttribute('role','group');group.setAttribute('aria-labelledby',title.id);group.append(title);}
  for(const tab of tabs)group.append(nav.querySelector('[data-tab="'+tab+'"]'));
  nav.append(group);
 }
 syncMobileTools();
 for(const button of document.querySelectorAll('[data-tab="features"],[data-tab="moderation"],[data-tab="community"]'))button.setAttribute('aria-pressed',String(currentTab===button.dataset.tab));
}

// --- search ---
// Words people type that are not on the page itself.
const SEARCH_WORDS={security:'raid spam links invites scam nuke antiraid protect',verification:'captcha roblox verify',moderation:'warn ban kick mute timeout punish history',logs:'audit history',channels:'join greet hello autorole leave slowmode lock',tickets:'support help apply application',roles:'reaction ranks permissions self',community:'xp top rank ideas votes',giveaways:'prize winner raffle',embeds:'announcement news schedule post',chat:'write talk send',tools:'poll vote autoresponder trigger custom reply nickname',features:'enable disable switch module plugin',home:'start overview stats activity setup auto',fishing:'game fish',washing:'game dishes'};
let searchParts=null,searchLoading='';
/** Every setting on every page, read from the page itself so it never gets out of date. */
function searchSettings(){
 if(searchParts)return searchParts;searchParts=[];const seen=new Set();
 for(const item of document.querySelectorAll('[data-panel] label,[data-panel] h3,[data-panel] h4,[data-panel] summary')){
  const tab=item.closest('[data-panel]').dataset.panel;if(['features','moderation','community'].includes(tab)||item.closest('.sr-only,[data-row],article'))continue;
  let section=item.closest('[data-section]')?.dataset.section.split(' ')[0]||'';const sections=(workspaceSections[tab]||[]).map(([id])=>id);if(sections.length&&!sections.includes(section))section=sections[0];
  const title=item.querySelector('strong')?.textContent||[...item.childNodes].filter(node=>node.nodeType===3).map(node=>node.textContent).join(' ')||item.querySelector('span')?.textContent||'',label=title.replace(/\s+/g,' ').trim().replace(/([a-z])\d+$/,'$1'),key=tab+section+label;
  if(label.length<3||label.length>70||seen.has(key))continue;seen.add(key);
  searchParts.push({tab,section,label,element:item,note:item.querySelector('small')?.textContent||''});
 }
 return searchParts;
}
function searchDashboard(query){
 const pages=dashboardSearchItems();if(!query)return pages;
 if(featureFor!==selected&&featureReady('serverFeatures')&&searchLoading!==selected){searchLoading=selected;const id=selected;api('guilds/'+id+'/features').then(data=>{if(selected===id&&featureFor!==id){featureData=data;featureFor=id;featureDrawn='';if($('tool-search-dialog').open)renderToolSearch();}}).catch(()=>{}).finally(()=>{searchLoading='';});}
 const score=(label,...rest)=>{const text=label.toLocaleLowerCase();return text===query?0:text.startsWith(query)?1:(' '+text).includes(' '+query)?2:text.includes(query)?3:query.length>2&&rest.join(' ').toLocaleLowerCase().includes(query)?4:9;};
 const place=item=>workspacePages[item.tab][0]+(item.section?' › '+(workspaceSections[item.tab]?.find(([id])=>id===item.section)?.[1]||''):'');
 const found=pages.map(item=>({...item,score:Math.min(score(item.label,item.name),score(item.name),(!item.section||item.section===workspaceSections[item.tab]?.[0]?.[0])&&SEARCH_WORDS[item.tab]?.split(' ').some(word=>word.startsWith(query))?2.8:9)}));
 if(featureReady('serverFeatures')&&featureFor===selected)for(const item of featureData?.features||[])found.push({tab:'features',section:'',label:item.name,hint:'Features › '+item.group+(item.enabled?' · on':' · off'),go:()=>openFeature(item.id),score:score(item.name,item.description,item.commands.join(' '))-.1});
 if(query.length>1)for(const item of searchSettings())if(allowedTool(item.tab))found.push({...item,hint:place(item),go:()=>showSetting(item),score:score(item.label,item.note)+.6});
 return found.filter(item=>item.score<5).sort((a,b)=>a.score-b.score).slice(0,30);
}
function flash(element){
 for(let parent=element.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
 element.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 element.classList.remove('found');void element.offsetWidth;element.classList.add('found');setTimeout(()=>element.classList.remove('found'),2600);
 (element.matches('label')?element.querySelector('input,select,textarea'):null)?.focus({preventScroll:true});
}
function showSetting(item){searchReturnFocus=null;chooseTool(item.tab,item.section);setTimeout(()=>{if(item.element.offsetParent)flash(item.element);},60);}

// --- features ---
let featureData=null,featureFor='',featureDrawn='',featureLoading='',openCard='',featureWish='';
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
const formId=id=>'feature-form-'+id,featureById=id=>featureData?.features.find(item=>item.id===id);
const editingFeature=()=>[...dirtyForms].some(id=>id.startsWith('feature-form-'));
async function loadFeatures(){
 const id=selected;if(!id)return;if(resourcesFor!==id)await loadResources();if(selected!==id||!featureReady('serverFeatures')||featureLoading===id)return;
 if(featureFor!==id){featureData=null;featureDrawn='';openCard='';$('feature-groups').replaceChildren();$('feature-packs').hidden=true;$('feature-undo').hidden=true;$('pack-result').hidden=true;featureNote('Loading features…');}
 featureLoading=id;
 try{const data=await api('guilds/'+id+'/features');if(selected!==id)return;featureFor=id;takeFeatures(data);}
 catch(error){if(selected===id)featureNote(error.message,'error');throw error;}
 finally{if(featureLoading===id)featureLoading='';}
}
function featureNote(text,type=''){$('feature-note').textContent=text;$('feature-note').className='notice '+type;}
function takeFeatures(data,force){
 featureData=data;const now=JSON.stringify([data,resources?.channels,resources?.roles]);
 // The page refreshes by itself. Never redraw under someone who is filling in a form.
 if(!force&&(now===featureDrawn||editingFeature()))return;
 featureDrawn=now;drawFeatures();
}
function drawFeatures(){
 const data=featureData,focus=document.activeElement?.closest?.('.feature')?.dataset.feature;
 featureNote(!data.canManage?'You can look around here. Changing features needs Manage Server.':data.canCreate?'':'You need Manage Channels before TAGGY can make channels for you. Until then, pick channels you already have.');
 $('feature-undo').hidden=!data.undo;if(data.undo)$('feature-undo-text').textContent=data.undo.label+'.';
 $('feature-packs').hidden=!data.canManage;$('pack-list').replaceChildren(...data.packs.map(drawPack));
 const groups=[...new Set(data.features.map(item=>item.group))];
 $('feature-groups').replaceChildren(...groups.map(name=>{const card=textElement('section','','card feature-group'),title=textElement('h3',name);title.id='features-'+name.toLowerCase();card.setAttribute('aria-labelledby',title.id);card.append(title,...data.features.filter(item=>item.group===name).map(drawFeature));return card;}));
 if(focus)document.querySelector('[data-feature="'+focus+'"] [role=switch]')?.focus({preventScroll:true});
 if(featureWish){const id=featureWish;featureWish='';openFeature(id);}
}
function drawPack(pack){
 const box=textElement('div','','pack'),left=pack.features.map(featureById).filter(item=>item&&!item.enabled),button=textElement('button',left.length?'Turn on':'All on');
 button.type='button';button.disabled=!left.length||!featureData.canCreate;button.setAttribute('aria-label',(left.length?'Turn on the ':'All on: ')+pack.name+' pack');
 box.append(textElement('h4',pack.name),textElement('p',pack.description,'muted'),textElement('p',pack.features.map(id=>featureById(id)?.name).join(', ')),button);
 button.addEventListener('click',async()=>{
  const id=selected,channels=left.flatMap(item=>item.fields.filter(field=>field.create&&!field.optional&&!item.config[field.key]).map(field=>(field.type==='voice'?'':'#')+field.create));
  if(busy||editingFeature()&&!confirm('Leave the settings you have not saved?')||!confirm('Turn on '+left.map(item=>item.name).join(', ')+'?'+(channels.length?'\n\nNew channels: '+channels.join(', '):'')))return;
  clearFeatureDrafts();const result=await action('guilds/'+id+'/features',{action:'pack',pack:pack.id,timeZone:zone()},pack.name+' pack is on.');if(!result||selected!==id)return;
  openCard='';$('pack-result').replaceChildren(...result.steps.map(step=>{const row=textElement('li');row.append(textElement('span',step.ok?'Done':'Failed','setup-state '+(step.ok?'ready':'blocked')),textElement('strong',step.name),textElement('span',step.detail,'muted'));return row;}));$('pack-result').hidden=false;
  if(result.steps.some(step=>!step.ok))showStatus('Not everything worked. See the list below.','error');await afterFeature(result);
 });
 return box;
}
const clearFeatureDrafts=()=>{for(const id of [...dirtyForms])if(id.startsWith('feature-form-'))clearDraft(id);};
async function afterFeature(result){nextFor='';try{await loadResources();}catch(error){showStatus(error.message,'error');}takeFeatures(result,true);}
/** Can it be switched on right away, or does something need choosing first? */
const isReady=item=>item.fields.every(field=>field.type==='rows'?!field.min||item.config[field.key].length>=field.min:!['channel','voice'].includes(field.type)||field.optional||item.config[field.key]&&(field.type==='voice'?featureData.voice:resources.channels).some(channel=>channel.id===item.config[field.key]));
function drawFeature(item){
 const box=textElement('article','','feature'),head=textElement('div','','feature-head'),text=textElement('div','','feature-text'),name=textElement('h4',item.name),toggle=document.createElement('input'),more=textElement('button',openCard===item.id?'Close':'Settings','quiet');
 box.dataset.feature=item.id;name.id='feature-'+item.id;toggle.type='checkbox';toggle.setAttribute('role','switch');toggle.checked=item.enabled;toggle.setAttribute('aria-labelledby',name.id);
 toggle.disabled=!featureData.canManage||!item.enabled&&item.missing.length>0;more.type='button';more.setAttribute('aria-expanded',String(openCard===item.id));more.setAttribute('aria-label',(openCard===item.id?'Close ':'')+item.name+' settings');
 text.append(name,textElement('p',item.description,'muted'));
 if(item.commands.length)text.append(textElement('p',item.commands.join('   '),'feature-commands'));
 if(item.missing.length)text.append(textElement('p','TAGGY needs '+item.missing.join(' and ')+' in Discord first.','feature-missing'));
 head.append(text,more,toggle);box.append(head);
 const show=open=>{if(openCard&&dirtyForms.has(formId(openCard))&&!confirm('Leave the settings you have not saved?'))return false;clearFeatureDrafts();openCard=open?item.id:'';drawFeatures();return true;};
 more.addEventListener('click',()=>{if(!busy)show(openCard!==item.id);});
 toggle.addEventListener('change',()=>{
  if(busy){toggle.checked=item.enabled;return;}
  if(toggle.checked&&!isReady(item)){toggle.checked=false;if(show(true)){const card=document.querySelector('[data-feature="'+item.id+'"]');card.querySelector('.feature-form select,.feature-form input,.feature-form button')?.focus();card.scrollIntoView({block:'nearest'});}return;}
  if(dirtyForms.has(formId(item.id))&&toggle.checked){toggle.checked=false;$(formId(item.id)).requestSubmit();return;}
  void saveFeature(item,toggle.checked,item.config).then(done=>{if(!done)toggle.checked=item.enabled;});
 });
 if(openCard===item.id)box.append(drawForm(item));
 return box;
}
async function saveFeature(item,enabled,config){
 const id=selected,result=await action('guilds/'+id+'/features',{action:'save',id:item.id,enabled,config},enabled?item.enabled?item.name+' saved.':'Turned on: '+item.name+'.':'Turned off: '+item.name+'. The settings are kept.');
 if(!result||selected!==id)return false;clearDraft(formId(item.id));if(enabled&&!item.enabled)openCard='';await afterFeature(result);return true;
}
function drawForm(item){
 const form=textElement('form','','feature-form'),footer=textElement('div','','form-footer'),save=textElement('button',item.enabled?'Save changes':'Turn on','primary');form.id=formId(item.id);form.setAttribute('aria-label',item.name+' settings');form.noValidate=false;
 const readers=item.fields.map(field=>{const [element,read]=drawField(field,item.config[field.key],item);form.append(element);return [field.key,read];});
 save.type='submit';save.disabled=!featureData.canManage||item.missing.length>0;footer.append(textElement('p',item.enabled?'':'Nothing happens until you turn it on.','caption'),save);form.append(footer);
 form.addEventListener('submit',event=>{event.preventDefault();if(busy)return;const config=Object.fromEntries(readers.map(([key,read])=>[key,read()]));if('timeZone' in item.config)config.timeZone=item.enabled&&item.config.timeZone!=='UTC'?item.config.timeZone:zone();void saveFeature(item,true,config);});
 return form;
}
const labelled=(text,control,hint)=>{const label=textElement('label',text),note=hint&&textElement('span',hint,'caption');if(note&&control.tagName==='TEXTAREA')label.append(note);label.append(control);if(note&&control.tagName!=='TEXTAREA')label.append(note);return label;};
/** Returns the control and a function that reads its value. */
function drawField(field,value,item){
 if(field.type==='rows')return drawRows(field,value);
 if(field.type==='switch'){const label=textElement('label','','autosetup-option'),box=document.createElement('input');box.type='checkbox';box.checked=value;label.append(box,textElement('span',field.label));return [label,()=>box.checked];}
 if(['channel','voice','role','choice','hour'].includes(field.type)){
  const select=document.createElement('select');let hint=field.hint||'';
  const add=(id,name)=>{const option=textElement('option',name);option.value=id;select.append(option);};
  if(field.type==='choice'){for(const [id,name]of field.choices)add(id,name);if(!field.choices.some(([id])=>id===value))add(value,value+' minutes');}
  else if(field.type==='hour'){for(let hour=0;hour<24;hour++)add(hour,new Date(2020,0,1,hour).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));hint='Time zone: '+(item?.enabled&&item.config.timeZone!=='UTC'?item.config.timeZone:zone()).replaceAll('_',' ');}
  else if(field.type==='role'){add('','Choose a role');for(const role of (resources?.roles||[]).filter(role=>role.editable))add(role.id,role.name);select.required=true;}
  else{
   const list=field.type==='voice'?featureData.voice:(resources?.channels||[]).filter(channel=>channel.canSend!==false),make=field.create&&featureData.canCreate,known=list.some(channel=>channel.id===value);
   add('',field.optional||'Choose a channel');if(make)add('new','Make '+(field.type==='voice'?'“'+field.create+'”':'#'+field.create)+' for me');for(const channel of list)add(channel.id,(field.type==='voice'?'':'#')+channel.name);
   select.required=!field.optional;if(!known)value=make&&!field.optional?'new':'';if(field.private)hint='Members must not be able to see this channel.';
  }
  select.value=String(value);
  // A role or channel that is gone leaves the select empty, so pick the blank line instead.
  if(select.selectedIndex<0)select.selectedIndex=0;
  return [labelled(field.label,select,hint),()=>['choice','hour'].includes(field.type)?Number(select.value):select.value];
 }
 const input=document.createElement(field.type==='text'&&field.max>100?'textarea':'input');
 if(field.type==='number'){input.type='number';input.min=field.min;input.max=field.max;input.inputMode='numeric';}
 else if(field.type==='text'){input.maxLength=field.max;if(input.tagName==='TEXTAREA')input.rows=3;}
 input.required=true;input.value=value;
 return [labelled(field.label,input,field.hint),()=>field.type==='number'?Number(input.value):input.value];
}
function drawRows(field,values){
 const box=textElement('fieldset','','feature-rows'),list=textElement('div',''),add=textElement('button',field.add);let rows=[];
 const sync=()=>{add.hidden=rows.length>=field.max;};
 const append=value=>{
  const row=textElement('div','','feature-row'),fields=textElement('div','','feature-row-fields'),remove=textElement('button','Remove','quiet');
  const readers=field.fields.map(inner=>{const [element,read]=drawField(inner,value?.[inner.key]??inner.value??'');fields.append(element);return [inner.key,read];}),entry={read:()=>Object.fromEntries(readers.map(([key,read])=>[key,read()]))};
  remove.type='button';remove.setAttribute('aria-label','Remove '+field.label.toLowerCase()+' '+(rows.length+1));
  remove.addEventListener('click',()=>{rows=rows.filter(item=>item!==entry);row.remove();sync();add.dispatchEvent(new Event('input',{bubbles:true}));add.focus();});
  row.append(fields,remove);list.append(row);rows.push(entry);sync();return row;
 };
 add.type='button';add.addEventListener('click',()=>{append().querySelector('select,input,textarea')?.focus();add.dispatchEvent(new Event('input',{bubbles:true}));});
 box.append(textElement('legend',field.label),list,add);for(const value of values)append(value);if(!values.length&&field.min)append();sync();
 return [box,()=>rows.map(row=>row.read())];
}
function openFeature(id){
 searchReturnFocus=null;
 if(currentTab!=='features'||featureFor!==selected){featureWish=id;if(currentTab!=='features')chooseTool('features');if(featureFor!==selected||!featureData)return;featureWish='';}
 if(openCard!==id){if(openCard&&dirtyForms.has(formId(openCard))&&!confirm('Leave the settings you have not saved?'))return;clearFeatureDrafts();openCard=id;drawFeatures();}
 const card=document.querySelector('[data-feature="'+id+'"]');if(card)setTimeout(()=>flash(card),60);
}
$('feature-undo-button').addEventListener('click',async()=>{
 const id=selected,undo=featureData?.undo;if(busy||!undo||!confirm('Undo “'+undo.label+'”? Channels TAGGY made for it are deleted if nobody has written in them.'))return;
 clearFeatureDrafts();const result=await action('guilds/'+id+'/features',{action:'undo',id:undo.id},'Undone.');if(!result||selected!==id)return;
 $('pack-result').hidden=true;if(result.kept.length)showStatus('Undone. Still there because people used them: '+result.kept.map(name=>'#'+name).join(', ')+'.','success');await afterFeature(result);
});
for(const button of document.querySelectorAll('[data-open-feature]'))button.addEventListener('click',()=>openFeature(button.dataset.openFeature));

// --- shared by the lists ---
function drawPager(element,{page,pages},go){
 element.hidden=pages<2;element.replaceChildren();if(pages<2)return;
 const step=(text,to)=>{const button=textElement('button',text);button.type='button';button.disabled=to<1||to>pages;button.addEventListener('click',()=>go(to));return button;};
 element.append(step('Newer',page-1),textElement('span','Page '+page+' of '+pages),step('Older',page+1));
}
function emptyState(text,label,run){const box=textElement('div','','empty-state');box.append(textElement('p',text));if(label){const button=textElement('button',label,'primary');button.type='button';button.addEventListener('click',run);box.append(button);}return box;}
const shortDate=at=>new Date(at).toLocaleString([], {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});

// --- moderation ---
let casePage=1,caseDrawn='',caseFor='';
async function loadCases(){
 const id=selected;if(!id)return;if(resourcesFor!==id)await loadResources();if(selected!==id||!featureReady('moderation'))return;
 if(caseFor!==id){caseFor=id;casePage=1;caseDrawn='';$('case-query').value='';$('case-type').value='';$('case-list').replaceChildren();$('case-pager').hidden=true;$('case-count').textContent='Loading cases…';}
 const query=new URLSearchParams({page:casePage});if($('case-query').value.trim())query.set('search',$('case-query').value.trim());if($('case-type').value)query.set('type',$('case-type').value);
 let data;try{data=await api('guilds/'+id+'/moderation?'+query);}catch(error){if(selected===id){$('case-count').textContent=error.message;caseDrawn='';$('case-list').replaceChildren();$('case-pager').hidden=true;}return;}
 if(selected!==id)return;const now=JSON.stringify(data);if(now===caseDrawn)return;caseDrawn=now;casePage=data.page;
 const kind=$('case-type'),picked=kind.value;if(kind.options.length===1){for(const type of data.types){const option=textElement('option',type.name);option.value=type.id;kind.append(option);}kind.value=picked;}
 const searching=Boolean($('case-query').value.trim()||picked);$('case-count').textContent=data.total?data.total.toLocaleString()+(data.total===1?' case':' cases'):'';
 $('case-list').replaceChildren(...(data.cases.length?data.cases.map(drawCase):[searching?emptyState('No case matches that.','Show everything',()=>{$('case-query').value='';kind.value='';casePage=1;void loadCases();}):emptyState('No cases yet. When staff use .warn, .timeout, .kick or .ban, it shows up here.')]));
 drawPager($('case-pager'),data,page=>{casePage=page;void loadCases().catch(error=>showStatus(error.message,'error'));$('case-search').scrollIntoView({block:'nearest'});});
}
function drawCase(item){
 const row=textElement('article','','case'+(item.removed?' removed':'')),head=textElement('div','','case-head');
 head.append(textElement('span',item.label,'case-kind '+item.type),textElement('strong',item.member),textElement('span','#'+item.id,'caption'));
 row.append(head,textElement('p',item.reason),textElement('p','By '+item.moderator+', '+shortDate(item.at)+(item.length?', for '+item.length:'')+(item.removed?'. Removed later':''),'caption'));
 if(item.type==='warn'&&!item.removed){const button=textElement('button','Remove warning','quiet');button.type='button';button.setAttribute('aria-label','Remove warning '+item.id+' from '+item.member);button.addEventListener('click',async()=>{if(busy||!confirm('Remove this warning from '+item.member+'? It stays on record as removed.'))return;if(await action('guilds/'+selected+'/moderation',{removeWarning:item.id},'Warning removed.'))await loadCases();});row.append(button);}
 return row;
}
$('case-search').addEventListener('submit',event=>{event.preventDefault();casePage=1;void loadCases().catch(error=>showStatus(error.message,'error'));});
$('case-search').addEventListener('input',event=>event.stopPropagation());
$('case-type').addEventListener('change',()=>{casePage=1;void loadCases().catch(error=>showStatus(error.message,'error'));});

// --- leaderboard and suggestions ---
let boardPage=1,boardFor='',boardDrawn='';
async function loadLeaderboard(){
 const id=selected;if(!id)return;if(resourcesFor!==id)await loadResources();if(selected!==id||!featureReady('community'))return;
 if(boardFor!==id){boardFor=id;boardPage=1;boardDrawn='';$('board-list').replaceChildren();$('board-pager').hidden=true;$('board-note').textContent='Loading…';}
 const data=await api('guilds/'+id+'/leaderboard?page='+boardPage);if(selected!==id)return;const now=JSON.stringify(data);if(now===boardDrawn)return;boardDrawn=now;boardPage=data.page;
 $('board-note').textContent=data.total?data.total.toLocaleString()+(data.total===1?' member has':' members have')+' XP.'+(data.enabled?'':' Levels are off, so nobody earns more right now.'):'';
 if(!data.members.length)$('board-list').replaceChildren(data.enabled?emptyState('Nobody has XP yet. It starts with the next message in your server.'):emptyState('Levels are off. Turn them on and members earn XP by chatting.','Turn on levels',()=>openFeature('levels')));
 else $('board-list').replaceChildren(...data.members.map(member=>{
  const row=textElement('li',''),who=textElement('div','','board-who'),bar=document.createElement('progress');bar.max=100;bar.value=member.progress;bar.setAttribute('aria-label',member.progress+'% of the way to level '+(member.level+1));
  who.append(textElement('strong',member.name),bar);row.append(textElement('span',member.place,'board-place'),who,textElement('span','Level '+member.level,'board-level'),textElement('span',member.xp.toLocaleString()+' XP','caption'));return row;}));
 drawPager($('board-pager'),data,page=>{boardPage=page;void loadLeaderboard().catch(error=>showStatus(error.message,'error'));});
 const [first,,last]=$('board-pager').children;if(first){first.textContent='Higher';last.textContent='Lower';}
}
let suggestionData=null,suggestionFor='',suggestionShow='open',suggestionDrawn='';
const SUGGESTION_STATES={open:'Open',approve:'Approved',done:'Done',deny:'Not planned'};
async function loadSuggestions(){
 const id=selected;if(!id)return;if(resourcesFor!==id)await loadResources();if(selected!==id||!featureReady('community'))return;
 if(suggestionFor!==id){suggestionFor=id;suggestionData=null;suggestionDrawn='';suggestionShow='open';$('suggestion-list').replaceChildren();$('suggestion-filter').replaceChildren();$('suggestion-note').textContent='Loading…';}
 const data=await api('guilds/'+id+'/suggestions');if(selected!==id)return;const now=JSON.stringify(data);
 if(now===suggestionDrawn||[...$('suggestion-list').querySelectorAll('input')].some(input=>input.value))return;suggestionDrawn=now;suggestionData=data;drawSuggestions();
}
function drawSuggestions(){
 const data=suggestionData;$('suggestion-note').textContent=data.items.length&&!data.enabled?'Suggestions are off, so no new ones come in.':'';
 $('suggestion-filter').hidden=!data.items.length;$('suggestion-filter').replaceChildren(...Object.entries(SUGGESTION_STATES).map(([state,name])=>{const button=textElement('button',name+' '+data.items.filter(item=>item.status===state).length);button.type='button';button.setAttribute('aria-pressed',String(state===suggestionShow));button.addEventListener('click',()=>{suggestionShow=state;drawSuggestions();$('suggestion-filter').querySelector('[aria-pressed=true]').focus();});return button;}));
 const items=data.items.filter(item=>item.status===suggestionShow);
 if(!data.items.length)$('suggestion-list').replaceChildren(data.enabled?emptyState('No suggestions yet. Members send one with .suggest and their idea.'):emptyState('Suggestions are off. Turn them on and members can send ideas for everyone to vote on.','Turn on suggestions',()=>openFeature('suggestions')));
 else if(!items.length)$('suggestion-list').replaceChildren(emptyState(suggestionShow==='open'?'You have answered every suggestion.':'Nothing here yet.'));
 else $('suggestion-list').replaceChildren(...items.map(drawSuggestion));
}
function drawSuggestion(item){
 const row=textElement('article','','case'),head=textElement('div','','case-head');head.append(textElement('strong',item.name),textElement('span','#'+item.id+', '+shortDate(item.at),'caption'));
 row.append(head,textElement('p',item.text));if(item.note)row.append(textElement('p','Staff note: '+item.note,'muted'));
 const tools=textElement('div','','suggestion-tools');
 if(suggestionData.canDecide){
  const note=document.createElement('input');note.maxLength=500;note.placeholder='Note for everyone (optional)';note.setAttribute('aria-label','Note for suggestion '+item.id);tools.append(note);
  for(const [status,name]of [['approve','Approve'],['done','Mark as done'],['deny','Not planned']])if(status!==item.status){const button=textElement('button',name);button.type='button';button.addEventListener('click',async()=>{if(busy)return;const id=selected,result=await action('guilds/'+id+'/suggestions',{id:item.id,status,note:note.value.trim()||item.note},'Suggestion #'+item.id+': '+SUGGESTION_STATES[status]+'.');if(!result||selected!==id)return;if(!result.posted)showStatus('Saved, but the post in Discord was deleted.','success');suggestionData=result;suggestionDrawn='';drawSuggestions();});tools.append(button);}
 }
 if(item.url){const link=textElement('a','See votes in Discord');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';tools.append(link);}
 row.append(tools);return row;
}
$('suggestion-list').addEventListener('input',event=>event.stopPropagation());

// --- what to do next, on Home ---
let nextFor='',nextLoading='';
async function loadNextSteps(){
 const id=selected;if(!id||nextFor===id||nextLoading===id)return;nextLoading=id;
 if($('next-steps').dataset.server!==id)$('next-steps').hidden=true;
 try{
  if(resourcesFor!==id)await loadResources();if(selected!==id)return;
  const [setup,features]=await Promise.all([featureReady('setup')?api('guilds/'+id+'/setup').catch(()=>null):null,featureReady('serverFeatures')?api('guilds/'+id+'/features').catch(()=>null):null]);if(selected!==id)return;
  if(features&&featureFor!==id&&!editingFeature()){featureData=features;featureFor=id;featureDrawn='';}
  const steps=[],open=(setup?.items||[]).filter(item=>['blocked','needs_setup'].includes(item.status)).sort((a,b)=>(b.status==='blocked')-(a.status==='blocked'));
  if(open.length>2&&featureReady('autoSetup')&&resources?.capabilities?.changeRoles!==false)steps.push(['Let Auto-Setup do it','TAGGY looks at your roles and channels and sets up tickets, logs and welcome messages.','Start',()=>chooseTool('home','setup')]);
  for(const item of open.slice(0,steps.length?1:2))steps.push([item.name,item.description,item.action?.label||'Open',()=>chooseTool(item.action?.tab||'home',item.action?.section||'setup')]);
  if(features?.canManage){const on=features.features.filter(item=>item.enabled).length;if(on<3)steps.push([on?'Turn on more features':'Turn on your first features',on+' of '+features.features.length+' are on. Levels, birthdays, a starboard and more are one click each.','Pick some',()=>chooseTool('features')]);}
  $('next-list').replaceChildren(...steps.slice(0,3).map(([title,text,label,run])=>{const row=textElement('div','','next-step'),words=textElement('div',''),button=textElement('button',label);button.type='button';button.addEventListener('click',run);words.append(textElement('strong',title),textElement('p',text,'muted'));row.append(words,button);return row;}));
  $('next-steps').hidden=!steps.length;$('next-steps').dataset.server=id;nextFor=id;
 }finally{if(nextLoading===id)nextLoading='';}
}
