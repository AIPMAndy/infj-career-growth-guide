
/* Navigation, local language preference and public links. Personal inputs never enter a link. */
(() => {
  const init = () => {
    const by = id => document.getElementById(id);
    const all = sel => Array.from(document.querySelectorAll(sel));
    const root = document.documentElement;
    const prefs = 'freekit.career.language';
    const params = new URLSearchParams(location.search);
    let preferred = params.get('lang');
    if (!['en','zh','zh-CN'].includes(preferred)) {
      try { preferred = localStorage.getItem(prefs); } catch {}
    }
    let english = preferred === 'en' || (!preferred && !/^zh/i.test(navigator.language || 'zh'));
    const t = (zh,en) => english ? en : zh;
    const locale = by('locale');
    const canonical = document.querySelector('link[rel="canonical"]').href;
    const title = document.title;
    const summary = document.querySelector('meta[name=description]');
    const abstract = summary.content;
    const menu = by('quick-menu'), toggle = by('show-menu');
    const close = () => { toggle.setAttribute('aria-expanded','false'); menu.hidden=true; };
    toggle.onclick = () => {
      if (!menu.hidden) return close();
      menu.hidden=false;
      toggle.setAttribute('aria-expanded','true');
    };
    document.addEventListener('click', e => { if (!toggle.contains(e.target)) close(); });
    document.addEventListener('keydown', e => {
      if (e.key==='Escape' && !menu.hidden) { close(); toggle.focus(); }
    });
    by('mast').addEventListener('focusout', e => { if (!by('mast').contains(e.relatedTarget)) close(); });
    const back = by('return-link');
    const setBack = () => { back.hidden = scrollY < window.innerHeight; };
    setBack();
    addEventListener('scroll', setBack, {passive:true});
    const handle=by('copy-handle'), copyLabel=handle.querySelector('[data-en]');
    const notice=by('copied');
    let timer;
    function clearCopyFeedback(){
      clearTimeout(timer);
      if(copyLabel.hasAttribute('data-zh')) copyLabel.textContent=t(copyLabel.dataset.zh,copyLabel.dataset.en);
      notice.textContent='';
    }
    const copy = async (value, message, button) => {
      if(button.hasAttribute('aria-busy')) return;
      clearCopyFeedback();
      button.setAttribute('aria-busy','true');
      const waiting=setTimeout(()=>{ notice.textContent=t('正在复制…','Copying…'); },200);
      try {
        await navigator.clipboard.writeText(value);
        notice.textContent=message();
        if(button===handle) copyLabel.textContent=t('已复制 AIPMAndy','Copied AIPMAndy');
      } catch {
        notice.textContent='';
        if(button===handle) copyLabel.textContent=t('手动复制 AIPMAndy','Select AIPMAndy');
        by('manual-text').value=value;
        by('manual').showModal();
        by('manual-text').focus();
        by('manual-text').select();
      } finally {
        clearTimeout(waiting);
        button.removeAttribute('aria-busy');
        clearTimeout(timer);
        timer=setTimeout(clearCopyFeedback,2600);
      }
    };
    by('manual-close').onclick = () => by('manual').close();
    handle.onclick=()=>copy('AIPMAndy',()=>t('已复制微信号 AIPMAndy','Copied WeChat ID AIPMAndy'),handle);
    const choices = all('#lead [data-choice]');
    const pick = params.get('topic');
    let active = choices.findIndex(b=>b.dataset.choice===pick);
    if (active<0) active=Math.max(0,choices.findIndex(b=>b.getAttribute('aria-pressed')==='true'));
    by('public-link').onclick = () => {
      const url = new URL(canonical);
      if (choices.length) url.searchParams.set('topic',choices[active].dataset.choice);
      url.searchParams.set('lang',t('zh','en'));
      copy(url.href, ()=>t('已复制公开链接，不含个人记录','Public link copied. Your records stay private.'),by('public-link'));
    };
    let refreshPractice;
    // Drafts are never persisted. Only the public exercise and language may enter a link.
    function mountPractice(config) {
      const box=by('practice-note'), fields=[by('note-left'),by('note-right')];
      const labels=fields.map(el=>by(el.id+'-label'));
      const drafts=new Map(), question=by('note-question'), when=by('note-window');
      const money=[];
      const topic=()=>choices.length?choices[active].dataset.choice:Object.keys(config.cases)[0];
      const referred=params.get('from')==='exercise';
      const invalidTopic=pick!==null && !choices.some(item=>item.dataset.choice===pick);
      const eventName='freekit:practice';
      const source=referred&&!invalidTopic?'exercise':document.referrer?'referral':'direct';
      function signal(action) {
        window.dispatchEvent(new CustomEvent(eventName,{detail:{guide:config.site,action,source}}));
      }
      let current='',ready=false,numberError=null;
      const complete=new Set();
      const result=by('note-preview'), feedback=by('practice-feedback'), response=by('note-response');
      const output=(a,b)=>{
        const text=(z,e)=>t(z,e).replace(/\{([ab])\}/g,(_,key)=>key==='a'?a:b);
        if (config.mode==='conversation') {
          if(current==='raise')return text('想约您聊聊报酬。这次我负责了{a}，接下来还要承担{b}。我们能一起看一下薪酬调整的依据吗？','Could we review my compensation? I was responsible for {a}. I’m also taking on {b}. How would that change my pay range?');
          if(current==='credit')return text('我们一起完成了{a}。其中我负责{b}，下次复盘时我可以分享具体做法。','Together we delivered {a}. I was responsible for {b}. I can share how I approached it at our next review.');
          if(current==='scope')return text('新任务是{a}。按目前的时间，{b}需要顺延。我们先确认一下优先级好吗？','The new request is {a}. To fit that in, I’d need to move {b}. Which should come first?');
          if(current==='counter')return text('谢谢你们的邀请。我有一项与岗位直接相关的成果，{a}。基于这个匹配度，我们能否再谈谈{b}？','Thank you for the offer. One relevant result I can bring to the role is {a}. Could we revisit {b} in light of that experience?');
          if(current==='brief')return text('我理解这次要交付的是{a}。验收安排是{b}。如果有出入，请告诉我。','My understanding is that I’ll deliver {a}. We’ll review it as follows: {b}. Is that right?');
          if(current==='team')return text('我观察到{a}。下一次能否试试{b}？你觉得需要什么支持？','I noticed {a}. Could we try {b} next time? What would help?');
          if(current==='talk')return text('我能承担{a}。要保证交付，需要先调整{b}。你看这样可行吗？','I can take on {a}. To deliver it, I’d need to adjust {b}. Would that work?');
        }
        return labels[0].textContent+'\n'+a+'\n\n'+labels[1].textContent+'\n'+b;
      };
      function draw(){
        const values=fields.map((el,j)=>el.value.trim()||'〔'+labels[j].textContent+'〕');
        result.textContent=output(...values);
        result.lang=root.lang;
        ready=!numberError&&fields.every(el=>el.value.trim());
        by('note-state').textContent=ready?t('已填好','Ready'):t('预览','Preview');
        if(ready&&box.open&&!complete.has(current)){
          complete.add(current);signal('draft_ready');
        }
      }
      function sync(){
        const next=topic(), recipe=config.cases[next];
        if(current!==next){
          if(current)drafts.set(current,fields.map(el=>el.value));
          current=next;
          fields.forEach((el,j)=>{el.value=drafts.get(next)?.[j]||'';el.removeAttribute('aria-invalid');});
        }
        by('practice-label').textContent=t(config.mode==='compare'?'整理'+recipe[0][0]:'写一份'+recipe[0][0],recipe[0][1]+' · Draft your own');
        by('practice-hint').textContent=t(...config.purpose);
        by('note-title').textContent=t(...recipe[0]);
        labels.forEach((el,j)=>el.textContent=t(...recipe[j+1]));
        by('note-consult-title').textContent=t('需要反馈？了解','Explore ')+t(...config.service[0]);
        by('note-scope').textContent=t(...config.service[1]);
        feedback.textContent=response.textContent='';
        if(referred){
          const welcome=by('practice-arrival');
          welcome.hidden=false;
          welcome.textContent=invalidTopic?t('原主题已变更，已打开默认练习。可在上方重新选择。','That topic has changed. This is the default exercise. You can choose another one above.'):t('你收到的是空白练习。填入自己的内容，即可复制或下载。','You’ve opened a blank exercise. Add your own details to copy or save a draft.');
        }
        draw();
      }

      const service=by('note-service');
      service.href='https://metaver.vip/services#'+config.target;
      service.addEventListener('click',()=>signal('service_open'));
      box.addEventListener('toggle',()=>{if(box.open)signal('exercise_open');});
      fields.concat(money).forEach(el=>el.addEventListener('input',()=>{
        if(fields.includes(el)&&el.value.trim())el.removeAttribute('aria-invalid');
        feedback.textContent='';
        draw();
      }));
      function validate(){
        draw();
        fields.forEach(el=>el.setAttribute('aria-invalid',String(!el.value.trim())));
        const missing=fields.find(el=>!el.value.trim());
        if(!ready){
          feedback.textContent=numberError?result.textContent:t('请补齐两项内容后再带走成稿。','Fill in both fields before copying or saving.');
          (numberError||missing).focus();
        }
        return ready;
      }
      async function take(id,value,message,action,area=feedback){
        const button=by(id);
        if(button.hasAttribute('aria-busy'))return;
        area.textContent=t('正在复制…','Copying…');
        await copy(value,()=>message,button);
        if(by('manual').open){
          area.textContent=t('自动复制未获允许，请在弹窗中手动复制。','Clipboard unavailable. Select and copy the text manually.');
        }else{
          area.textContent=message;signal(action);
        }
      }
      by('note-copy').onclick=()=>{if(validate())take('note-copy',result.textContent,t('成稿已复制，可粘贴后再编辑。','Draft copied. You can edit it after pasting.'),'draft_copied');};
      by('note-save').onclick=()=>{
        if(!validate())return;
        try{
          const a=document.createElement('a');
          a.href=URL.createObjectURL(new Blob([result.textContent+'\n'],{type:'text/plain;charset=utf-8'}));
          a.download=config.site+'-'+current+'.txt';
          document.body.append(a);a.click();a.remove();
          setTimeout(()=>URL.revokeObjectURL(a.href),30000);
          feedback.textContent=t('已请求下载。若未保存，请复制成稿。','Download requested. You can copy the draft if it doesn’t save.');
          signal('download_requested');
        }catch{feedback.textContent=t('此处无法下载，请复制成稿。','Download unavailable. Copy the draft instead.');}
      };
      by('note-share').onclick=()=>{
        const url=new URL(canonical);
        if(choices.length)url.searchParams.set('topic',current);
        url.searchParams.set('lang',t('zh','en'));
        url.searchParams.set('from','exercise');url.hash='practice-note';
        take('note-share',url.href,t('已复制空白练习链接，不含填写内容。','Blank exercise link copied. Your entries stay private.'),'blank_link_copied');
      };
      by('note-consult').addEventListener('toggle',e=>{if(e.target.open)signal('coaching_details');});
      by('note-id').onclick=()=>take('note-id','AIPMAndy',t('已复制微信号 AIPMAndy。','Copied WeChat ID AIPMAndy.'),'wechat_copied',response);
      [question,when].forEach(el=>el.addEventListener('input',()=>{el.removeAttribute('aria-invalid');response.textContent='';}));
      by('note-pitch').onclick=()=>{
        const empty=[question,when].find(el=>!el.value.trim());
        if(empty){
          response.textContent=empty===question?t('请写下想请教的具体问题。','Please add your question.'):t('请选择期望时间。','Choose a timeframe.');
          empty.setAttribute('aria-invalid','true');empty.focus();return;
        }
        const pitch=t('Andy 你好，我想了解','Hi Andy, I’m interested in ')+t(...config.service[0])+t('。','. ')+
          '\n'+question.value.trim()+'\n'+t('期望时间为','Preferred timing is ')+when.selectedOptions[0].textContent+
          '\n'+t('请介绍服务方式、费用和可约时间。','Could you share the format, fee and availability?');
        take('note-pitch',pitch,t('已复制，尚未发送。可自行粘贴到微信。','Copied, not sent. Paste into WeChat if you wish.'),'inquiry_copied',response);
      };
      if(location.hash==='#practice-note')box.open=true;
      return sync;
    }

    function choose(n) {
      active=(n + choices.length) % choices.length;
      all('a[href]').forEach(setReadingLink);
      choices.forEach((b,i) => b.setAttribute('aria-pressed', String(i===active)));
      all('#lead [data-panel]').forEach((p,i) => {p.hidden=i!==active;});
      update();
      refreshPractice?.();
    }
    choices.forEach((b,i) => b.addEventListener('click', () => choose(i)));
    const change = node => node.dispatchEvent(new Event('change',{bubbles:true}));
    const resetSearch = node => { node.value=''; node.dispatchEvent(new Event('input',{bubbles:true})); };

    function update(){}
    by('next').onclick=()=>choose(active+1);
    by('prev').onclick=()=>choose(active-1);


    // Localize the original tools while preserving form values, native listeners and saved data.
    const strings = {
    "换个关键词或清除筛选条件试试。": "Try another keyword or clear your filters.",
    "收藏作品": "Save title",
    "标记作品已完成": "Mark complete",
    "✓ 已复制": "✓ Copied",
    "微信号已复制：AIPMAndy": "Copied WeChat ID AIPMAndy",
    "✓ 已复制：AIPMAndy": "✓ Copied AIPMAndy",
    "Crucial Conversations · Kerry Patterson 等": "Crucial Conversations · Kerry Patterson et al.",
    "看完方法，还想解决自己的职业问题？": "Need help applying this at work?",
    "求职定位、升职路径、谈薪准备，可以了解我的咨询与陪跑服务。": "Explore coaching for your job search, promotion or pay conversation.",
    "微信联系 Andy ↗": "WeChat · Andy ↗",
    "查看官网服务 →": "Coaching details →",
    "把每周的实际工作产出存成晋升证据。": "Save an example of your work each week for your next promotion review.",
    "我是 AI酋长Andy，做过腾讯、百度的 AI 产品工作，也做过 AI 创业公司 VP。现在主要帮助职场人解决职业发展、求职和 AI 能力成长的问题。": "I’m Andy. I worked on AI products at Tencent and Baidu and was a VP at an AI startup. I now help people navigate career choices, job searches and AI skills.",
    "很多人在工作里很负责，却很少系统整理成果、争取资源或谈清楚下一步。这个项目想把书影音里可借鉴的片段，变成你能使用的职场练习。": "It’s easy to overlook the results of your own work. These exercises turn moments in books and films into ways to document results, ask for resources and plan your next step.",
    "INFJ 属于流行人格类型标签，不能科学可靠地预测职业表现或晋升机会。影视剧情仅供分析与启发，请不要模仿不当管理行为。内容属于一般职业发展建议。": "INFJ is a preference label. It cannot reliably predict career performance or promotion. Use fictional scenes for discussion and avoid copying harmful behaviour. This is general guidance.",
    "了解职业成长陪跑 ↗": "Career coaching ↗",
    "在 GitHub 提建议 / Star ↗": "Suggestions and stars on GitHub ↗",
    "正在准备求职、升职、加薪，或者想把 AI 用进自己的工作？先到官网了解服务内容，觉得合适再联系我。": "For help with an application, a promotion, a pay review or AI at work, read about the services first.",
    "本项目的全部书影音推荐继续免费开放；咨询与陪跑为独立的付费服务，不承诺拿到 Offer 或加薪结果。": "The collection is free. Coaching is a separate paid service and cannot guarantee a job or a raise.",
    "添加微信 · 请注明「INFJ 职场指南」": "Mention “INFJ career guide” on WeChat",
    "个人官网与服务说明": "Website and services",
    "查看求职咨询 / 职业成长陪跑服务 →": "Job search and career coaching →",
    "© 2026 AI酋长Andy · MIT License": "© 2026 Andy · MIT License",
    "官网 metaver.vip": "Website · metaver.vip",
    "咨询服务": "Coaching",
    "INTJ 姊妹篇": "INTJ companion guide",
    "可靠、耐心和跨代际尊重，往往能形成非职位性的影响力。": "Patience, reliability and respect across generations build influence.",
    "本周主动帮一位跨职能同事解决一个具体阻塞，事后问对方是否真的有帮助。": "Help a colleague on another team clear one obstacle this week. Ask afterwards whether it helped.",
    "帮助别人也需要边界，别把额外劳动常态化。": "Set limits so extra work stays optional.",
    "将分散的事实、人的需求和证据整理成能推动决策的主张。": "Bring facts, people’s needs and evidence into one proposal.",
    "挑一个近期项目，用「问题—证据—动作—结果」写一页成果说明，给上级看。": "Write a one-page account for your manager covering the problem, evidence, action and result.",
    "强硬争取权益时仍须核对事实与职业边界。": "Check the facts and respect professional boundaries when advocating for yourself.",
    "电影刻画了真实历史歧视，不应简化为个人沟通技巧问题。": "The film depicts historical discrimination. Communication skills alone could never have fixed it.",
    "用问题和证据推动群体重新审视假设，比直接贴标签更有效。": "Questions and evidence help a group reconsider assumptions.",
    "下次会议用「我们依据的关键假设是什么？」开启一次建设性质疑。": "At your next meeting, ask which key assumption the decision depends on.",
    "电影中的陪审情境无法直接等同企业决策流程。": "Jury deliberations differ from workplace decisions.",
    "把印象判断转为可以讨论的指标，并说明指标如何支持决策。": "Turn impressions into measures and explain how each informs a decision.",
    "建立一张晋升证据表：目标、基线、行动、变化、个人贡献和证据链接。": "Record a goal, baseline, action, change, personal contribution and evidence link for a promotion review.",
    "数字不能覆盖全部价值；避免挑选有利指标掩盖代价。": "Report costs alongside gains. A single measure rarely tells the whole story.",
    "沟通表现可以通过练习与支持改善，不必等「天生擅长表达」。": "Practice and support can improve communication.",
    "用手机录一段 60 秒项目汇报，按结论、依据、请求重新说一遍。": "Record a one-minute update. Try again with your conclusion, supporting facts and one request.",
    "电影讲的是特定历史人物经历，不能替代针对语言障碍的专业支持。": "Speech difficulties may call for professional support beyond this film.",
    "通过专业准备和具体行动回应偏见，别把外界标签当能力上限。": "Preparation and visible work can help challenge assumptions about your abilities.",
    "为目标岗位列出三项必要技能，用已有项目或练习各形成一份作品证据。": "List three skills for your target job. Choose a project or make a sample to demonstrate each.",
    "不要把结构性偏见全部归因于个人努力不够。": "Effort alone cannot undo structural bias.",
    "在资源受限时，清楚识别机会、训练关键技能与维护基本生存条件。": "Protect essentials while looking for opportunities and training key skills.",
    "写一份转岗验证计划：两周联系 5 位从业者，验证技能缺口和真实招聘标准。": "Over two weeks, ask five people in your target field about skill gaps and hiring criteria.",
    "电影中的极端风险不适合作为普遍职业建议；保留现金缓冲。": "The film shows exceptional risks. Keep room for essential expenses.",
    "能力、身份认同与情绪障碍可能同时影响职业选择，支持关系很重要。": "Ability, identity, emotions and support can all shape career decisions.",
    "列出三个「我做不到」的判断，逐个写出可验证的反证与下一步实验。": "List three things you think you cannot do. For each, find counterevidence and a small test.",
    "心理困扰需合适支持，影视故事不能当治疗建议。": "A story cannot replace appropriate mental health support.",
    "关系、权责和利益需要在合作开始时明确定义，靠默契容易出问题。": "Agree on roles and rewards before a collaboration begins.",
    "为一个合作项目补齐书面约定：范围、负责人、决策权、收益、退出机制。": "Document the scope, owner, decision rights, rewards and exit terms for one shared project.",
    "电影有戏剧改编，具体人物对错不应用来判断真实法律责任。": "A dramatised film cannot establish anyone’s legal liability.",
    "职业沟通需要事实透明、倾听和对对方处境的理解。": "Be candid about the facts. Listen to how the decision affects the other person.",
    "准备一次困难沟通：先写清已确定事实、影响、可提供的资源与下一步。": "Before a difficult conversation, list confirmed facts, impact, available support and next steps.",
    "组织裁员涉及法律与制度责任，不能只靠话术优化。": "Layoffs involve legal and organisational responsibilities beyond the conversation.",
    "任务交付除了认真，还涉及协同、汇报节奏和风险预警。": "Reliable delivery depends on coordination, regular updates and early warnings.",
    "做一份周报：本周结果、下周重点、需要支持、风险各写一条。": "Write one line each on results, next week’s priority, help needed and risks.",
    "剧中部分职场文化不值得照搬。": "Question workplace customs shown in the series before adopting them.",
    "留下证据、识别利益相关方并坚持底线，有助于厘清责任。": "Records and a clear view of everyone involved help clarify responsibility.",
    "给高风险任务建立邮件纪要：事项、确认人、期限、依赖和异议。": "For a high-risk task, recap the decision, approver, deadline, dependencies and objections in writing.",
    "剧情冲突高度夸张，现实中不要模仿报复式对抗。": "The conflict is exaggerated. Avoid retaliation at work.",
    "职业回归可以靠技能更新、人脉与可展示成果逐步累积。": "Refresh skills, contacts and work samples as you return.",
    "选一个目标岗位，拆出三项核心能力并制定一份 30 天更新计划。": "Pick a target role, identify three core skills and make a 30-day plan to refresh them.",
    "美国法律行业背景与国内职场制度不同。": "The US legal profession operates under different rules from workplaces in China.",
    "区分名义职权、实际影响力与关键利益，能减少无效沟通。": "Separate formal authority from actual influence and personal interests.",
    "为当前项目画一张决策地图：拍板者、建议者、执行者、受影响者。": "Map who decides, advises, carries out and feels the impact of one project.",
    "大量操纵与失范行为只适合分析，不适合模仿。": "Treat manipulation and misconduct as material for analysis only.",
    "高压吼叫不应被包装为高绩效管理。": "Shouting under pressure undermines good management.",
    "短期影响力如果靠扭曲事实取得，长期可能摧毁信任。": "Distorting facts for a quick win can destroy trust.",
    "为自己的获客或汇报列出三条不能触碰的诚信底线，给合作方明确承诺。": "Name three ethical limits for sales or reporting. Tell partners what you commit to.",
    "主人公的不道德及违法行为不能作为职场技巧。": "Avoid copying deceptive or unlawful behaviour.",
    "刻意训练、竞赛反馈与支持网络共同影响表现。": "Training, competition feedback and support all shape performance.",
    "挑一个影响晋升的硬技能，连续 14 天做可检查的练习并记录反馈。": "Choose a skill that affects your promotion. Practise for 14 days and keep work samples and feedback.",
    "成绩与天赋的戏剧化呈现不代表现实成长曲线。": "Real improvement rarely follows a dramatic story arc.",
    "把技术能力翻译成业务价值，才能推动资源与跨部门合作。": "Explain how technical work helps the business so other teams can decide how to help.",
    "用 90 秒说明你的项目：解决谁的问题、效果如何、需要什么资源。": "Give a 90-second pitch covering whose problem you solve, the result and resources needed.",
    "剧中创业情境带有讽刺，不能当作商业决策依据。": "The show satirises startups. Use real evidence for business decisions.",
    "有效表达需要理解对方在意的动机、风险与判断标准。": "Understand the listener’s motives, risks and standards.",
    "做一次汇报前，先和利益相关人访谈 10 分钟，确认其最在意的一项指标。": "Spend ten minutes with a stakeholder before your presentation. Identify their most important measure.",
    "剧中的性别歧视与其他不当行为需要批判看待。": "Look critically at discrimination and misconduct in the series.",
    "识别自己的需要和情绪，才能更清楚地设置协作边界。": "Recognising your needs makes it easier to set limits.",
    "挑一项额外请求，试着说「我能做 A，但 B 要顺延，优先级怎么排？」。": "Try responding to a request with “I can take on A if B moves back. Which comes first?”",
    "心理体验因人而异，不能按人格标签统一解释。": "A personality label cannot explain everyone’s experience.",
    "区分事实观察、感受、需要与明确请求，让对话更可执行。": "Separate observations, feelings, needs and requests.",
    "把一句抱怨改写成「我观察到…，这影响…，我希望下次…」。": "Rewrite a complaint using “I noticed … The effect was … Next time, could we …?”",
    "不适合要求员工单方面包容不合理管理。": "Employees should never have to tolerate unreasonable management on their own.",
    "任何方法都无法保证谈薪成功。": "No script guarantees a raise.",
    "先结论后理由，能让复杂信息更易被快速判断。": "A conclusion up front helps the reader assess complex information.",
    "把最近一次周报改为：一句结论、三项证据、一个决策请求。": "Rewrite a weekly update as one conclusion, three supporting facts and a decision request.",
    "结构清晰不能替代真实数据和判断。": "Clear structure still needs sound data and judgement.",
    "理解社会认同、互惠等影响机制，也要尊重对方的自主判断。": "Social proof and reciprocity influence decisions. Leave others room to decide.",
    "在跨部门协作前，用实际用户反馈或小范围试点证明价值。": "Bring customer feedback or a small pilot result to your next cross-team discussion.",
    "避免将心理机制用于操纵。": "Avoid manipulating people.",
    "识别论点、证据、假设与替代解释，能减少拍脑袋。": "Look for claims, evidence, assumptions and competing explanations.",
    "针对一个业务结论，写出两条反例和一项可验证的关键假设。": "For one business conclusion, write two counterexamples and an assumption you can test.",
    "批判性思考不意味着无休止质疑。": "Good criticism leaves room for action.",
    "围绕长期目标设定原则与优先事项，让日常选择服务职业发展。": "Let long-term priorities guide everyday choices.",
    "写出未来一年目标岗位要求，再给本周时间表标记与目标相关的事项。": "List what your target job will require in a year. Mark this week’s activities that move you closer.",
    "自我管理无法完全解决组织资源或公平性问题。": "Poor resources and unfair treatment may require wider changes.",
    "用连续专注时段处理认知要求高的任务，有助于产出高质量成果。": "Protect uninterrupted time for demanding work.",
    "每周预约两个 90 分钟专注时段，提前与团队同步可联系的时间。": "Reserve two 90-minute focus sessions each week. Tell teammates when you will be available.",
    "不同岗位需要的协作与响应节奏不同。": "Adapt your response times to your role.",
    "识别少数高杠杆事项并为它们分配资源；拒绝要带优先级讨论。": "Concentrate on a few high-impact tasks and discuss trade-offs.",
    "把任务按影响与紧急度排序，与上级明确本周前三优先。": "Rank tasks by impact and urgency. Agree on the top three for this week with your manager.",
    "不能对职位有刚性要求的员工简单要求「学会拒绝」。": "Some roles leave little discretion to decline work.",
    "认知偏差提示我们：重大决定应补充基准率、备选方案与反面证据。": "Consider base rates, alternatives and counterevidence before major decisions.",
    "在下一份提案加一页：最可能出错的三个前提与应对措施。": "Add a page to your next proposal listing three assumptions likely to fail and a response to each.",
    "书中个别研究结论存在复制与适用边界，避免当成万能定律。": "Some findings have disputed replications. Check how well they fit each situation.",
    "把学习嵌入环境和现有流程，降低持续行动门槛。": "Fit practice into a routine you already follow.",
    "确定一个 15 分钟日练技能，持续 14 天记录作品和反馈。": "Practise one skill for 15 minutes a day. Save examples and feedback for two weeks.",
    "习惯只能提高执行稳定性，不能替代正确方向。": "Check whether the skill still serves your goal.",
    "区分立场与利益，提前准备替代方案、客观标准及可能交换条件。": "Separate stated positions from interests. Prepare alternatives and objective criteria.",
    "谈薪前记录目标区间、依据、可接受替代方案和不接受的底线。": "Record your target range, evidence, acceptable alternatives and walk-away point.",
    "涉及劳动合同与法律问题时，应结合当地法规和专业建议。": "For employment contracts, check local rules and seek qualified advice as needed.",
    "领导力涉及信任、影响、培养人才与持续执行，可以逐项观察。": "Look for trust, influence, staff development and follow-through.",
    "本周为一位同事做一次有效授权：目标、资源、权限与回顾时间。": "Delegate one task this week. Agree on the goal, resources, authority and review date.",
    "书中的「法则」是作者经验框架，并非科学定律。": "The principles reflect the author’s experience and have limits.",
    "把反复出现的判断沉淀成可更新规则，有利于团队协同。": "Document recurring decisions as rules the team can update.",
    "把一次成功与失败决策各复盘一遍，提炼一条可检验规则。": "Review one good decision and one poor one. Write a rule you can test next time.",
    "企业文化与个人价值观不同，不能照单全收。": "Check whether each principle fits your values and workplace.",
    "以目标、现实、选择与行动构成对话，帮助成员形成自主方案。": "Questions about goals, reality, options and action help others shape a solution.",
    "一次 1 对 1 尝试四问：目标是什么、现状如何、还有哪些选择、下一步做什么。": "In a one-to-one, ask what they want, where things stand, what else they could try and what comes next.",
    "教练式提问不能代替必要的明确指导与绩效责任。": "Managers still need to give direction and take responsibility for performance.",
    "长期互惠的人际联系，比临时求助更有韧性。": "Long-term relationships grow through mutual help.",
    "本周联系两位旧同事，先交流近况并提供一项实际帮助。": "Reconnect with two former colleagues this week. Ask how they are and offer practical help.",
    "不要把人际关系变成纯粹的利益交换。": "Respect the relationship even when there is nothing to gain.",
    "管理方式、劳动条件与制度差异会改变合作关系与效率。": "Management, working conditions and local systems shape cooperation.",
    "做一次跨团队问题复盘，分别记录目标冲突、信息差和流程障碍。": "Review a cross-team issue. Separate conflicting goals, missing information and process obstacles.",
    "纪录片呈现特定情境，不能泛化不同文化的成员。": "This is one workplace. Avoid generalisations about cultures.",
    "高标准、角色互补和团队关系之间存在持续张力。": "High standards, complementary roles and relationships can pull in different directions.",
    "分析团队中三种关键角色，明确每人的贡献标准与协作依赖。": "Choose three team roles. Describe each person’s contribution and who they depend on.",
    "精英竞技体育中的强压方式不适宜直接移植到办公室。": "Elite sports pressure can harm an office team.",
    "价值观、叙事表达与公众信任可以持续塑造影响力。": "Personal values, storytelling and public trust shape influence.",
    "把个人介绍改为：我的背景、解决的问题、可验证成果、下一步目标。": "Introduce yourself through your background, the problem you solve, verifiable results and your next goal.",
    "公众人物的资源与路径具有特殊性。": "Public figures have particular resources and opportunities.",
    "长期打磨能力、审美与流程，最终形成鲜明的专业风格。": "Sustained attention to craft, judgement and process gives you a distinctive style.",
    "选一个你希望别人提起你的专业标签，设计两个月能展示的一个作品。": "Pick one skill you want people to associate with you. Plan a work sample to share in two months.",
    "个人品牌需要建立在实际交付之上。": "Build your reputation on work you actually delivered.",
    "☐ 标记完成": "☐ Mark done",
      "☑ 已完成": "☑ Done",
      "复制此作品链接 ↗": "Copy link ↗",
      "复制微信 AIPMAndy": "Copy WeChat ID",
      "查看官网咨询服务 ↗": "View coaching ↗",
      "想把这条方法用到自己的晋升、谈薪或职业选择中？可以联系 Andy 讨论具体问题。": "Want to discuss applying this to a real career decision? You can ask Andy.",
      "每一个任务都需要现实行动，不靠打卡制造成就感。": "Try each step at work and record what happened.",
      "每天一个具体动作，7 天跑通职业价值表达的最小闭环。": "Practise explaining your impact in seven steps.",
      "四周围绕成果、沟通、协作和谈判，每周交付一个可展示的产物。": "Finish one item each week on evidence, communication, teamwork and negotiation.",
      "✓ 收藏、阅读进度和计划勾选仅保存在你当前浏览器。本网站无需登录、不上传个人信息，换设备或清理缓存后可能丢失。": "Saved titles, completed works and checkmarks stay in this browser. Export a backup before changing devices or clearing site data.",
      "新增免费本地台账：项目、本人贡献、可核验结果与原始来源，支持 CSV 备份，不收集客户信息。": "Log a project, your role, the outcome and a source on this device. Export a CSV for backup.",
      "DAY 1 · 写下你想争取的下一个岗位，以及三个判断标准": "Day 1 · Choose a target role and three criteria.",
      "DAY 2 · 整理近期三个贡献，补齐可核实的结果证据": "Day 2 · Collect three contributions and verify the results.",
      "DAY 3 · 挑一部作品，只学一个动作并写成一句行动计划": "Day 3 · Pick a work and write one action to try.",
      "DAY 4 · 把一份工作汇报改成「结论—证据—请求」": "Day 4 · Rewrite an update around your conclusion, evidence and request.",
      "DAY 5 · 向上级确认当前目标与晋升评价标准": "Day 5 · Confirm current goals and promotion criteria with your manager.",
      "DAY 6 · 对一项额外需求做优先级沟通，练习边界表达": "Day 6 · Discuss priorities before accepting extra work.",
      "DAY 7 · 复盘本周行动，预约一次正式职业发展沟通": "Day 7 · Review the week and book a career conversation.",
      "第 1 周｜形成一页晋升证据清单：指标、结果、本人贡献、链接": "Week 1 · Summarise results, metrics, your part and links on a single page.",
      "第 2 周｜完成一次结构化工作汇报，收集听众反馈并改稿": "Week 2 · Give a structured update, get feedback and revise it.",
      "第 3 周｜推动一次跨团队协作，记录目标、角色与最终产出": "Week 3 · Record the goal, roles and outcome of a cross-team project.",
      "第 4 周｜准备谈薪/晋升方案：客观依据、目标、底线和替代选项": "Week 4 · Prepare the evidence, target, minimum and alternatives for a pay or promotion conversation.",
      "查看原始记录模板 →": "Download original template (Chinese, MD) ↓",
    "全部": "All",
    "全部章节": "All chapters",
    "复制微信号": "Copy WeChat ID",
    "微信": "WeChat",
    "微信 AIPMAndy": "WeChat AIPMAndy",
    "微信 AIPMAndy · 复制": "WeChat AIPMAndy · Copy",
    "个人官网": "Personal site",
    "公司官网": "Company site",
    "星觉科技官网": "Company site",
    "个人网站": "Personal site",
    "作者官网": "About Andy",
    "个人网站 ↗": "Personal site ↗",
    "GitHub 项目 ↗": "GitHub ↗",
    "咨询与陪跑 ↗": "Coaching ↗",
    "AI酋长Andy": "Andy",
    "导出进度": "Export",
    "导入进度": "Import",
    "打印": "Print",
    "完成凭证": "Evidence",
    "完成凭证：": "Evidence",
    "具体怎么做": "Action",
    "卡住怎么办": "If you get stuck",
    "受阻怎么办": "If you get stuck",
    "阅读本章完整攻略 ↗": "Read this chapter in Chinese ↗",
    "搜索任务": "Search tasks",
    "搜索任务、行动或困难": "Search tasks",
    "筛选章节": "Filter by chapter",
    "章节筛选": "Filter by chapter",
    "行动卡": "Task cards",
    "辅助决策工具": "Decision tools",
    "没有符合条件的任务，换个关键词试试。": "No matching tasks. Try another keyword.",
    "重置筛选": "Clear filters",
    "电影": "Films",
    "书籍": "Books",
    "电视剧": "Series",
    "纪录片": "Documentaries",
    "关闭详情": "Close details",
    "♡ 加入收藏": "♡ Save",
    "♥ 已收藏": "♥ Saved",
    "♥ 取消收藏": "♥ Unsave",
    "○ 标记已完成": "○ Mark done",
    "✓ 取消完成": "✓ Undo",
    "✓ 已完成": "✓ Done",
    "全部作品": "All titles",
    "联系 Andy": "Contact Andy",
    "完整攻略": "Full guide",
    "打开模板 ↗": "Open template ↗",
    "入门": "Beginner",
    "进阶": "Intermediate",
    "挑战": "Advanced",
    "管理": "Management",
    "面试": "Interviews",
    "跳槽": "Switch jobs",
    "谈薪": "Negotiation",
    "晋升": "Promotion",
    "保证发薪月数": "Guaranteed pay periods",
    "复制话术": "Copy script",
    "关闭": "Close",
    "深色模式": "Dark mode",
    "浅色模式": "Light mode",
    "最后整理：2026-10-12。薪酬和职位的法律、商业与个案限制须自行核对。": "Updated 12 October 2026. Check the terms and rules for your own situation.",
    "知道自己应该卖什么": "Choose a service",
    "知道第一单怎么成交": "Win a first order",
    "知道什么时候该停下来": "Know when to pause",
    "明确卖什么": "Define your service",
    "准备成交材料": "Prepare your pitch",
    "接触真实客户": "Speak to potential clients",
    "报价、交付或复盘": "Quote, deliver or review",
    "每天具体做什么": "Daily steps",
    "已经有技能，但不知道怎样卖到海外": "Have a skill you want to offer overseas?",
    "个人网站与微信": "Website and WeChat",
    "当前条件下没有任务，可重置筛选查看全部任务。": "No matches. Clear filters to see all tasks.",
    "下载原始异常记录": "Download original records",
    "确认替换旧记录": "Confirm replacement",
    "手动标记岗位当前阶段，系统保存你曾达到的最高阶段，粗略展示各环节推进情况。": "Update each application by hand. The tracker remembers the furthest stage you reached.",
    "以你手动标记的「曾到达最高阶段」统计；它假定流程逐级推进，跳步会高估中间阶段，不能算真实转化率。": "Counts assume you went through each earlier stage. Skipping steps can overstate intermediate totals.",
    "第1周期初可动用现金（元）": "Cash at the start of week 1 (CNY)",
    "导出我填的13周CSV ↓": "Export my 13 weeks (CSV) ↓",
    "📅 13周真实现金流表": "13-week cash flow",
    "成果证据台账": "Evidence log",
    "升职加薪一页纸": "One-page promotion case",
    "面试案例卡": "Interview story cards",
    "Offer 对比决策表": "Offer comparison",
    "轻量开始": "A quick start",
    "长期积累": "Long-term practice",
    "微信 AIPMAndy ↗": "WeChat AIPMAndy ↗",
    "20条岗位定价表": "Compare 20 roles",
    "STAR成果故事": "STAR examples",
    "晋升沟通话术": "Promotion script",
    "谈薪话术": "Salary script",
    "Offer核对清单": "Offer checklist",
    "5行结果周报": "Five-line weekly update",
    "穿普拉达的女王": "The Devil Wears Prada",
    "实习生": "The Intern",
    "永不妥协": "Erin Brockovich",
    "隐藏人物": "Hidden Figures",
    "十二怒汉": "12 Angry Men",
    "点球成金": "Moneyball",
    "国王的演讲": "The King’s Speech",
    "律政俏佳人": "Legally Blonde",
    "当幸福来敲门": "The Pursuit of Happyness",
    "心灵捕手": "Good Will Hunting",
    "社交网络": "The Social Network",
    "在云端": "Up in the Air",
    "未生": "Misaeng",
    "半泽直树": "Hanzawa Naoki",
    "傲骨贤妻": "The Good Wife",
    "继承之战": "Succession",
    "熊家餐馆": "The Bear",
    "风骚律师": "Better Call Saul",
    "后翼弃兵": "The Queen’s Gambit",
    "硅谷": "Silicon Valley",
    "广告狂人": "Mad Men",
    "我的解放日志": "My Liberation Notes",
    "非暴力沟通": "Nonviolent Communication · Marshall B. Rosenberg",
    "关键对话": "Crucial Conversations · Kerry Patterson et al.",
    "金字塔原理": "The Pyramid Principle · Barbara Minto",
    "影响力": "Influence · Robert B. Cialdini",
    "学会提问": "Asking the Right Questions · M. Neil Browne、Stuart M. Keeley",
    "高效能人士的七个习惯": "The 7 Habits of Highly Effective People · Stephen R. Covey",
    "深度工作": "Deep Work · Cal Newport",
    "精要主义": "Essentialism · Greg McKeown",
    "思考，快与慢": "Thinking, Fast and Slow · Daniel Kahneman",
    "原子习惯": "Atomic Habits · James Clear",
    "谈判力": "Getting to Yes · Roger Fisher、William Ury、Bruce Patton",
    "领导力21法则": "The 21 Irrefutable Laws of Leadership · John C. Maxwell",
    "原则": "Principles · Ray Dalio",
    "高绩效教练": "Coaching for Performance · John Whitmore",
    "别独自用餐": "Never Eat Alone · Keith Ferrazzi、Tahl Raz",
    "美国工厂": "American Factory",
    "最后之舞": "The Last Dance",
    "成为": "Becoming",
    "主厨的餐桌": "Chef’s Table",
    "从一个职场问题开始。": "Find a workplace question.",
    "没有必须看完的清单。先找到你眼下最需要解决的难题。": "Start with the question you want to solve today.",
    "搜索作品或问题": "Search the library",
    "搜索作品、职场问题、关键词…": "Search by title or topic…",
    "按能力筛选": "Skill",
    "全部能力": "All skills",
    "按类型筛选": "Format",
    "全部类型": "All formats",
    "全部方向": "All skills",
    "职业定位": "Career direction",
    "价值表达": "Showing your impact",
    "向上管理": "Managing up",
    "边界与谈判": "Negotiation",
    "影响力与协作": "Collaboration",
    "带队与晋升": "Leadership",
    "只看收藏": "Saved only",
    "隐藏已完成": "Hide completed",
    "🎲 帮我选一部": "Pick for me",
    "暂时没有匹配的作品": "No matches yet",
    "清除筛选": "Clear filters",
    "知道很多道理，不如练一次。": "Try it at work",
    "导出我的完成记录 ↓": "Export progress ↓",
    "从「被动做事」到「主动表达」": "Make your work visible",
    "为下一次晋升谈话准备证据": "Gather evidence for your next review",
    "打开证据台账 ↗": "Open evidence log ↗",
    "作品给启发。": "Start with a story.",
    "行动带来变化。": "Apply it at work.",
    "职业问题，": "Career questions?",
    "可以直接聊。": "Ask Andy.",
    "复制微信号 ↗": "Copy WeChat ID ↗",
    "01 · 你可能遇到的问题": "01 · The question",
    "02 · 值得借鉴的思路": "02 · What to learn",
    "03 · 今天就能做的事": "03 · Try this today",
    "04 · 别学偏了": "04 · Watch out for",
    "电影 / 向上管理": "Film / Managing up",
    "领导要求模糊、任务又急，怎么减少返工？": "How can you avoid rework when a brief is vague and urgent?",
    "观察上级真正关心的标准、优先级和时间限制；不要把高压文化误认为专业能力。": "Notice your manager’s priorities, deadlines and standards. Pressure alone tells you little about professionalism.",
    "接到任务时用一句话复述目标：要给谁看、何时交、怎样算合格，再争取一次中途校准。": "Restate the audience, deadline and acceptance criteria in one sentence. Agree on a check-in halfway through.",
    "电影里的苛刻管理和牺牲生活不值得模仿。": "Avoid copying the harsh management or personal sacrifices in the film.",
    "资历或性格与同事不同，怎么建立信任？": "How do you build trust with people unlike you?",
    "成果做了很多，却没人看见？": "Who sees what you contribute?",
    "专业能力强却缺少展示机会？": "How do you put your skills on display?",
    "开会想反对多数意见，却怕冲突？": "How can you disagree with the group in a meeting?",
    "想争取晋升，怎样证明创造了价值？": "What would demonstrate your impact in a promotion review?",
    "开会或汇报紧张，怎么开口？": "What can you say first when you feel nervous in a meeting?",
    "被刻板印象低估，如何突破？": "How do you challenge assumptions about your abilities?",
    "准备换赛道，担心从零开始？": "Are you worried about starting from scratch in a new field?",
    "有能力却不敢追求更大的岗位？": "What keeps you from applying for a bigger role?",
    "团队合作和利益分配不清，怎么防止冲突？": "How do you agree on roles and rewards before a dispute?",
    "不得不沟通坏消息，如何兼顾清晰与尊重？": "How can you deliver bad news with clarity and respect?",
    "新人如何快速理解组织规则？": "How do you learn the unwritten rules as a newcomer?",
    "被推责或遇到不合理要求怎么办？": "How do you handle blame or unreasonable demands?",
    "职业停滞后，怎么重建专业身份？": "How do you rebuild your professional identity after a setback?",
    "高层关系复杂，如何识别真正的决策者？": "Who actually makes the decision?",
    "从个人贡献者变成主管，最难改变什么？": "What changes most when you start managing people?",
    "为了业绩，哪些底线不能碰？": "What lines would you refuse to cross for a target?",
    "如何从技能优势发展为职业竞争力？": "How can you turn a skill into a career advantage?",
    "技术做得好，但业务方听不懂怎么办？": "How do you explain technical work to a business audience?",
    "方案常被否，怎样让建议被听见？": "How can your suggestions get a fair hearing?",
    "不愿拒绝别人，工作总被塞满？": "Is saying yes filling your calendar?",
    "表达诉求时，容易变成争论？": "Why does asking for something lead to an argument?",
    "谈绩效或加薪时，一紧张就回避？": "Do you avoid talking about pay or performance?",
    "汇报太长，领导听不到重点？": "What gets lost in a long update?",
    "没有管理头衔，如何推动别人配合？": "How can you win cooperation without formal authority?",
    "面对强势意见时，怎么独立判断？": "How do you think independently around strong opinions?",
    "工作很忙，却不知道怎么走向晋升？": "Where does promotion fit into a busy week?",
    "会议很多，拿不出有分量的成果？": "Which meetings leave room for work that matters?",
    "总是接活，自己的重要项目做不完？": "Which requests push your priorities aside?",
    "领导和自己都容易凭直觉拍板？": "How often do you and your manager rely on instinct?",
    "想积累专业能力，总是坚持不了？": "What keeps you from practising a skill regularly?",
    "如何合理争取薪资、职责和资源？": "How can you negotiate pay, scope and resources?",
    "即将带团队，需要补哪些管理能力？": "What do you need to learn before leading a team?",
    "复杂决策老靠临场感觉，怎么办？": "How do you prepare for a complex decision?",
    "带人时总忍不住直接给答案？": "Can you coach someone without giving the answer?",
    "能力有了，却缺少机会和同行支持？": "How can you find opportunities and support from peers?",
    "跨文化团队为什么反复沟通失败？": "Where does cross-cultural communication go wrong?",
    "优秀个人如何影响团队表现？": "How can a skilled individual help the team perform?",
    "公开表达和职业身份要怎样建立？": "How can you build a professional voice in public?",
    "想在行业里建立辨识度，该从哪开始？": "Where can you start building a reputation in your field?",
    "专业成果需要可见性、支持者和制度层面的公平机会。": "Good work needs visibility, allies and fair access to opportunities.",
    "流程、反馈、角色分工和团队情绪，会同时决定交付质量。": "Delivery depends on roles, feedback, process and team morale.",
    "高风险对话需要共同目标、可核对的事实与安全的沟通氛围。": "Find a shared goal and check the facts before a high-stakes conversation.",
    "写下过去三个月你解决的三个关键难题，每个补一项可核实的结果证据。": "List three problems you solved in the past three months. Add one verifiable outcome for each.",
    "为团队挑一个反复出现的错误，制定责任人、检查点和改进回顾。": "Pick a recurring mistake. Agree on an owner, a checkpoint and a review.",
    "写一份谈薪提纲：贡献证据、市场参照、具体诉求、替代方案。": "Outline your results, market comparisons, request and fallback plan."
};
    const original = new WeakMap();
    function lookup(s) {
      if (Object.prototype.hasOwnProperty.call(strings,s)) return strings[s];

      return s
        .replace(/^(电影|电视剧|纪录片|书籍)\s*\/\s*(.*?)$/,(_,kind,skill)=>strings[kind]+' / '+(strings[skill]||skill))
        .replace(/^更新 (.+) 的状态$/, 'Update the stage for $1')
        .replace(/^删除记录 (.+)$/, 'Remove record for $1')
        .replace(/^(\d+ \/ \d+) 个结果$/, '$1 results')
        .replace(/^证据累计 (\d+) \/ 24；当前证据最少：(.+)。这是自评.*$/,(_,score,names)=>score+' / 24 points. Practise '+names.split('、').map(n=>strings[n]).join(' and ')+'. This is a self-assessment, not a promotion prediction.')
        .replace(/^持续年度保底税前现金：(.+)\n首年如签字费符合兑现条件：(.+)\n另有非保证浮动奖金预估：(.+)（不计入保底）$/,'Guaranteed annual gross pay $1\nFirst year with eligible signing bonus $2\nAdditional variable bonus $3')
        .replace(/^显示 (\d+) 项 · 总计 (\d+) 项$/, 'Showing $1 of $2 tasks')
        .replace(/^已完成 (\d+) \/ (\d+) 项$/, '$1 of $2 done')
        .replace(/^当前显示\s*(\d+) 项$/, '$1 shown')
        .replace(/^(\d+)项$/, '$1 tasks')
        .replace(/^第(\d+)周$/, 'Week $1')
        .replace(/^(\d+(?:\.\d+)?)个月$/, '$1 months')
        .replace(/^约 ([\d,]+) 元$/, 'About ¥$1')
        .replace(/^(\d+ \/ \d+) 天$/, '$1 days')
        .replace(/^(\d+) 薪$/, '$1 months')
        .replace(/^找到 (\d+) \/ (\d+) 部 \/ 本作品$/, '$1 of $2 titles')
        .replace(/^第(\d+)章 · (.*?) · (\d+\/\d+)$/,(_,n,x,f)=>n+' · '+(strings[x]||x)+' · '+f)
        .replace(/^S(\d+-\d+) · (定位|简历|渠道|面试|入职)$/,(_,id,x)=>'S'+id+' · '+strings[x])
        .replace(/^(?:完成：?|标记完成：?)(.*)$/, (z,k)=>strings[k]?'Mark complete — '+strings[k]:z)
        .replace(/(◈ |▥ |▤ |◎ |↗ )?(电影|电视剧|纪录片|书籍|系统思维|决策判断|情绪与自洽|职业与商业|沟通与关系|执行与成长|职业定位|向上管理|价值表达|影响力与协作|带队与晋升|边界与谈判)(?= · |$| \/ )/g, (z,icon,k)=>(icon||'')+(strings[k]||k));
    }
    window.guideTerm = s => english ? lookup(s) : s;
    function translateNode(node){
      const parent=node.parentElement;
      if(!parent || parent.closest('script,style,textarea,svg,#lead,#mast,#support,#practice-note,#manual,.notice-pop,[data-en],[contenteditable]')) return;
      if(parent.closest('#jobRows td') && !parent.matches('option,button') && !parent.hasAttribute('colspan')) return;
      if(original.has(node)){
        const [zh,en]=original.get(node);
        if(node.data===en || node.data===zh){
          const next=t(zh,en);
          if(next!==node.data)node.data=next;
          return;
        }
        original.delete(node);
      }
      if(!english || !/[\u4e00-\u9fff]/.test(node.data))return;
      const source=node.data, s=source.trim();
      const translation=lookup(s);
      if(s===translation) return;
      if(parent.tagName==='OPTION' && !parent.hasAttribute('value'))parent.value=parent.value;
      const en=source.replace(s,()=>translation);
      original.set(node,[source,en]);
      node.data=en;
    }

    // A separate tab keeps the current exercise and scroll position while reading Chinese material.
    const sourceLinks = new WeakMap();
    function setReadingLink(a) {
      if (!sourceLinks.has(a)) {
        const ref = a.getAttribute('href') || '';
        if (!/^(?!https?:|\/|#)[^?#]+\.(?:html|md|pdf)(?:#.*)?$/i.test(ref)) return;
        sourceLinks.set(a, ['href','target','rel','title','download'].map(name=>[name,a.getAttribute(name)]));
      }
      const saved=sourceLinks.get(a);
      if (!english) {
        for(const [name,value] of saved) {
          if (value===null) a.removeAttribute(name); else a.setAttribute(name,value);
        }
        return;
      }
      if(saved[0][1].endsWith('.md')){
        a.download=saved[0][1].split('/').pop();
        a.title='Download original Markdown file in Chinese';
        return;
      }
      const resource = new URL(saved[0][1],location.href);
      if (["evidence.html"].includes(resource.pathname.split('/').pop())) {
        resource.searchParams.set('lang','en');
        if (choices[active]) resource.searchParams.set('topic',choices[active].dataset.choice);
        a.href=resource.href;
      } else {
        a.target='_blank';
        a.relList.add('noopener');
        a.title='Original in Chinese · Close the new tab to return';
      }
    }
    function localizeReader(scope){
      if(scope.nodeType===1) {
        if(scope.matches('a[href]')) setReadingLink(scope);
        scope.querySelectorAll('a[href]').forEach(setReadingLink);
      }
      if(scope.nodeType===3) return translateNode(scope);
      if(scope.nodeType!==1 || scope.matches('script,style,textarea,svg,#lead,#mast,#support,#practice-note,#manual,[data-en]'))return;
      const nodes=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
      while(nodes.nextNode())translateNode(nodes.currentNode);
      for (const el of [scope,...scope.querySelectorAll('[placeholder],[aria-label]')]) {
        if (el.closest('#lead,#mast,#support,#practice-note,#manual,[data-label-en]'))continue;
        for(const attr of ['placeholder','aria-label','title']) {
          if (!el.hasAttribute(attr)) continue;
          const key='data-original-'+attr;
          const value=el.getAttribute(key)||el.getAttribute(attr);
          const en=lookup(value);
          if(value!==en){
            el.setAttribute(key,value);
            el.setAttribute(attr,t(value,en));
          }
        }
      }
    }
    new MutationObserver(records=>{
      if(!english)return;
      for(const record of records){
        if(record.type==='characterData')translateNode(record.target);
        else record.addedNodes.forEach(localizeReader);
      }
    }).observe(document.body,{childList:true,subtree:true,characterData:true});


    function applyLanguage() {
      clearCopyFeedback();
      root.lang=t('zh-CN','en');
      document.title=t(title,"INFJ career cinema · Andy");
      summary.content=t(abstract,"Browse 41 films, series, books and documentaries with short exercises for leading, negotiating and communicating at work.");
      locale.textContent=t('EN','中文');
      locale.lang=t('en','zh-CN');
      locale.setAttribute('aria-label',t('EN · Switch to English','中文 · 切换为中文'));
      all('[data-en]').forEach(el => {
        if (!el.hasAttribute('data-zh')) el.dataset.zh=el.textContent;
        el.textContent=t(el.dataset.zh,el.dataset.en);
      });
      all('[data-label-en]').forEach(el => {
        if (!el.dataset.labelZh) el.dataset.labelZh=el.getAttribute('aria-label');
        el.setAttribute('aria-label',t(el.dataset.labelZh,el.dataset.labelEn));
      });
      by('en-hint').hidden=!english;
      if (choices.length) choose(active);
      else { update(); refreshPractice(); }
      by('en-hint').textContent="Original Markdown files and downloads are in Chinese. Your progress stays in this browser.";
      localizeReader(document.body);
    }
    locale.onclick = () => {
      english=!english;
      try { localStorage.setItem(prefs,t('zh','en')); } catch {}
      if (params.has('lang')) {
        const here=new URL(location.href);
        here.searchParams.delete('lang');
        try { history.replaceState(null,'',here); } catch {}
      }
      applyLanguage();
    };
    refreshPractice=mountPractice({
      "cases": {
        "brief": [
          [
            "交付确认话术",
            "Handoff message"
          ],
          [
            "要交什么、给谁",
            "Deliverable and recipient"
          ],
          [
            "截止时间与验收标准",
            "Deadline and acceptance criteria"
          ]
        ],
        "credit": [
          [
            "贡献说明",
            "Credit for your work"
          ],
          [
            "团队取得的成果",
            "Team achievement"
          ],
          [
            "我具体做了什么",
            "My contribution"
          ]
        ],
        "team": [
          [
            "带队反馈",
            "Feedback for a teammate"
          ],
          [
            "我看到的具体行为",
            "What I observed"
          ],
          [
            "下一次想请对方怎么做",
            "Next action to request"
          ]
        ],
        "talk": [
          [
            "协商话术",
            "Negotiating scope"
          ],
          [
            "可以承担的部分",
            "What I can take on"
          ],
          [
            "需要调整的条件",
            "What needs to change"
          ]
        ]
      },
      "site": "infj-career-growth-guide",
      "purpose": [
        "把刚才的场景换成自己的工作",
        "Rehearse a scene from work"
      ],
      "service": [
        [
          "高管陪跑",
          "Leadership coaching"
        ],
        [
          "想确认晋升差距？可了解如何与导师梳理职责、证据和下一阶段目标。",
          "Review responsibilities, promotion evidence and next steps with a mentor."
        ]
      ],
      "target": "executive",
      "mode": "conversation"
    });
    applyLanguage();
  };
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
