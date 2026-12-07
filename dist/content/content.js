var CampusFillContent=(function(e){Object.defineProperty(e,Symbol.toStringTag,{value:`Module`});function t(e){return(e??``).replace(/\s+/g,` `).trim()}function n(e){return t(e).replace(/\s*\*+$/,``).trim()}function r(e,t){let n=e.getRootNode();if(n&&typeof n.getElementById==`function`){let e=n.getElementById(t);if(e)return e}if(n&&`querySelector`in n)try{let e=n.querySelector(`[id="${CSS.escape(t)}"]`);if(e)return e}catch{}return e.ownerDocument.getElementById(t)}function i(e){if(!e.id)return null;let t=`label[for="${CSS.escape(e.id)}"]`,n=e.getRootNode();if(n&&`querySelector`in n){let e=n.querySelector(t);if(e)return e}return e.ownerDocument.querySelector(t)}function a(e){let r=e.cloneNode(!0);return r.querySelectorAll(`input, select, textarea, button`).forEach(e=>e.remove()),n(t(r.textContent))}function o(e){return e.getAttribute(`role`)===`heading`||e.closest(`[role="heading"], h1, h2, h3, h4`)?!0:/^H[1-6]$/.test(e.tagName)}function s(e){let i=e.getAttribute(`aria-labelledby`);if(!i)return{primary:``,description:``};let a=[];for(let n of i.split(/\s+/)){if(!n)continue;let i=r(e,n);if(!i)continue;let s=t(i.textContent);s&&a.push({el:i,text:s,heading:o(i)})}if(a.length===0)return{primary:``,description:``};let s=!!e.closest(`[role="listitem"]`),c=a.filter(e=>e.heading).map(e=>n(e.text));if(c.length>0){let e=a.filter(e=>!e.heading).map(e=>e.text);return{primary:c.join(` `),description:e.join(` `)}}return s&&a.length>1?{primary:n(a[0].text),description:a.slice(1).map(e=>e.text).join(` `)}:{primary:n(a.map(e=>e.text).join(` `)),description:``}}function c(e){return s(e).primary}function l(e){let n=e.getAttribute(`aria-describedby`);if(!n)return``;let i=[];for(let a of n.split(/\s+/)){if(!a)continue;let n=r(e,a);if(n){let e=t(n.textContent);e&&i.push(e)}}return i.join(` `).slice(0,180)}function u(e){let r=e.closest(`[role="listitem"]`);if(!r)return``;let i=r.querySelector(`[role="heading"]`);return i?n(t(i.textContent)):``}function d(e){let n=e.closest(`[role="listitem"]`);if(!n)return``;let r=s(e).description;if(r)return r.slice(0,180);let i=n.querySelector(`[role="heading"]`)?.parentElement;if(i){let e=i.cloneNode(!0);e.querySelectorAll(`[role="heading"], [role="radiogroup"], [role="listbox"], [role="radio"], [role="checkbox"], [role="button"], input, textarea, select, button`).forEach(e=>e.remove());let n=t(e.textContent);if(n&&n.length<=220)return n}return``}function f(e){let r=e.closest(`td, th`);if(r&&r.previousElementSibling){let e=n(t(r.previousElementSibling.textContent));if(e&&e.length<=120)return e}let i=e.closest(`dd`);if(i&&i.previousElementSibling?.tagName===`DT`){let e=n(t(i.previousElementSibling.textContent));if(e&&e.length<=120)return e}let a=e;for(let e=0;e<3&&a;e++){let e=a.previousElementSibling;if(e&&!e.querySelector(`input, select, textarea`)){let r=n(t(e.textContent));if(r&&r.length<=140)return r}a=a.parentElement}return``}function p(e){if(e.labels&&e.labels.length>0){let t=Array.from(e.labels).map(a).filter(Boolean);if(t.length>0)return t.join(` `)}let r=i(e);if(r){let e=a(r);if(e)return e}let o=e.closest(`label`);if(o){let e=a(o);if(e)return e}return u(e)||c(e)||n(t(e.getAttribute(`aria-label`)))||f(e)}function m(e){return u(e)||c(e)||n(t(e.getAttribute(`aria-label`)))||f(e)}function h(e){let n=t(e.getAttribute(`aria-label`));if(n)return n;let r=e.cloneNode(!0);return r.querySelectorAll(`input, textarea, select, button`).forEach(e=>e.remove()),t(r.textContent)||t(e.getAttribute(`data-answer-value`)||e.getAttribute(`data-value`))}function g(e){if(e.labels&&e.labels.length>0){let t=Array.from(e.labels).map(a).filter(Boolean);if(t.length>0)return t.join(` `)}let n=i(e);if(n){let e=a(n);if(e)return e}let r=e.closest(`label`);if(r){let e=a(r);if(e)return e}return t(e.nextSibling?.textContent)||t(e.getAttribute(`aria-label`))||t(e.value)}function _(e){let r=e.closest(`fieldset`);return r?n(t(r.querySelector(`:scope > legend`)?.textContent)):``}function v(e){let n=[],r=l(e);r&&n.push(r);let i=d(e);if(i&&!r.includes(i)&&n.push(i),n.length>0)return n.join(` `).slice(0,200);let a=e.closest(`div, section, li, tr`);return a?t(a.querySelector(`.hint, .help, small, [data-hint]`)?.textContent).slice(0,160):``}var y=new Set([`hidden`,`password`,`search`,`submit`,`button`,`reset`,`image`,`color`,`range`]);function b(e){let t=e;for(;t&&t.nodeType===Node.ELEMENT_NODE;){if(t.id===`campusfill-floating-host`||t.hasAttribute(`hidden`)||t.getAttribute(`aria-hidden`)===`true`)return!0;let e=t.ownerDocument.defaultView?.getComputedStyle(t);if(e&&(e.display===`none`||e.visibility===`hidden`))return!0;if(t.parentElement)t=t.parentElement;else{let e=t.getRootNode();t=e&&`host`in e?e.host:null}}return!1}function x(e){return b(e)?e.labels&&e.labels.length>0?Array.from(e.labels).some(e=>!b(e)):e.parentElement?!b(e.parentElement):!1:!0}function S(e){let t=(e.getAttribute(`type`)||`text`).toLowerCase();if(y.has(t)||t===`radio`||t===`checkbox`)return null;switch(t){case`email`:return`email`;case`tel`:return`tel`;case`number`:return`number`;case`url`:return`url`;case`date`:return`date`;case`file`:return`file`;default:return`text`}}function C(e,t){if(e.name.trim()){let n=e.form;return`${t}:${n?n.getAttribute(`id`)||n.getAttribute(`name`)||`form`:`doc`}:${e.name.trim()}`}let n=e.closest(`fieldset, [role="radiogroup"], [role="group"], [role="listitem"]`);return n?`${t}:fs:${n.querySelector(`legend, [role="heading"]`)?.textContent?.trim()??``}:${Array.from(e.ownerDocument.querySelectorAll(`fieldset, [role="listitem"]`)).indexOf(n)}`:`${t}:single:${e.id||Math.random().toString(36).slice(2)}`}function w(e,n){let r=e[0];if(!r)return n;let i=r.closest(`[role="listitem"]`);if(i){let e=i.querySelector(`[role="heading"]`)?.textContent,n=t(e).replace(/\s*\*+$/,``).trim();if(n)return n}let a=r.closest(`fieldset, [role="radiogroup"], [role="group"]`);if(a){let e=t(a.querySelector(`:scope > legend`)?.textContent).replace(/\s*\*+$/,``).trim();if(e)return e;let n=a.getAttribute(`aria-labelledby`);if(n){let e=n.split(/\s+/).map(e=>r.ownerDocument.getElementById(e)?.textContent?.trim()).filter(Boolean).join(` `).replace(/\s*\*+$/,``).trim();if(e)return e}let i=t(a.getAttribute(`aria-label`)).replace(/\s*\*+$/,``).trim();if(i)return i}return n}function T(e){if(e.selectedIndex<0)return!1;let t=e.options[e.selectedIndex];if(!t)return!1;let n=t.value.trim(),r=t.textContent?.trim().toLowerCase()??``;return!n||e.selectedIndex===0&&/^(select|choose|pick|--)/.test(r)?!1:e.selectedIndex>0}function E(e){return e.getAttribute(`aria-disabled`)===`true`||e.hasAttribute(`disabled`)}function ee(e){if(e.closest(`[role="radiogroup"]`))return!0;let n=t(e.getAttribute(`aria-label`)).toLowerCase();return n===`other response`||n.startsWith(`other response`)}function te(e){let t=[],n=[],r=[],i=[],a=[],o=0,s=e=>{if(e.nodeType===Node.ELEMENT_NODE){let c=e,l=c.tagName;if(l===`INPUT`||l===`TEXTAREA`||l===`SELECT`)t.push(c);else{let e=c.getAttribute(`role`)?.toLowerCase();e===`radiogroup`?n.push(c):e===`checkbox`?r.push(c):e===`listbox`?i.push(c):e===`listitem`&&a.push(c)}if(l===`IFRAME`){let e=c;if(!(e.getAttribute(`width`)===`0`||e.getAttribute(`height`)===`0`||b(e)))try{e.contentDocument||(o+=1)}catch{o+=1}}c.shadowRoot&&s(c.shadowRoot)}let c=e.firstChild;for(;c;)s(c),c=c.nextSibling};return s(e),{nativeControls:t,ariaRadioGroups:n,ariaCheckboxes:r,ariaListboxes:i,listItems:a,inaccessibleFrameCount:o}}function D(e){let n=t(e);if(!n)return null;let r=/^(.+?),\s*response for\s+(.+)$/i.exec(n);if(r)return{row:t(r[1]),col:t(r[2])};let i=/^(.+?)\s*(?::|,|\|)\s*(.+)$/.exec(n);return i?{row:t(i[1]),col:t(i[2])}:null}function ne(e){let n=Array.from(e.querySelectorAll(`[role="columnheader"], thead th`)).map(e=>t(e.textContent)).filter(Boolean);if(n.length>=2)return n;let r=Array.from(e.querySelectorAll(`[role="row"], tr`)).filter(e=>!b(e));for(let e of r){if(e.querySelector(`[role="checkbox"], input[type="checkbox"]`))break;let n=Array.from(e.children).map(e=>t(e.textContent)).filter(Boolean);if(n.length>=2)return n}return[]}function O(e){if(b(e))return null;let n=Array.from(e.querySelectorAll(`[role="checkbox"]`)).filter(e=>!b(e)&&!E(e)&&!e.querySelector(`input[type="checkbox"]`)),r=Array.from(e.querySelectorAll(`input[type="checkbox"]`)).filter(e=>!b(e)&&!e.disabled&&!e.readOnly),i=n.length>=4,a=i?n:r;if(a.length<4)return null;let o=ne(e),s=Array.from(e.querySelectorAll(`[role="group"], [role="row"], tr`)).filter(e=>a.filter(t=>e.contains(t)).length>=2);if(s.length>=2){let e=[];for(let n of s){let r=a.filter(e=>n.contains(e)),i=t(n.getAttribute(`aria-label`));if(!i){let e=n.cloneNode(!0);e.querySelectorAll(`[role="checkbox"], input[type="checkbox"]`).forEach(e=>e.remove()),i=t(n.querySelector(`[role="rowheader"], th`)?.textContent||e.textContent)}let s=r.map((e,n)=>{let r=t(e.getAttribute(`aria-label`)),a=D(r),s=a?.col||(r&&r.toLowerCase()!==i.toLowerCase()?r:``)||o[n]||t(e.getAttribute(`data-answer-value`)||e.getAttribute(`value`))||`Col ${n+1}`,c=a?.row||i;return!i&&c&&(i=c),{colLabel:s,element:e}});i&&s.length>=2&&e.push({rowLabel:i,cells:s})}if(e.length>=2)return{mode:i?`aria`:`native`,rows:e}}let c=new Map;for(let e of a){let t=D(e.getAttribute(`aria-label`)||``);if(!t)continue;let n=c.get(t.row)??[];n.push({colLabel:t.col,element:e}),c.set(t.row,n)}if(c.size>=2){let e=[];for(let[t,n]of c.entries())n.length>=2&&e.push({rowLabel:t,cells:n});if(e.length>=2)return{mode:i?`aria`:`native`,rows:e}}return null}function k(e){let n=[],r=new Set,i=e=>{r.has(e)||(r.add(e),n.push(e))};e.querySelectorAll(`[role="option"]`).forEach(i);let a=[e.getAttribute(`aria-controls`)||``,e.getAttribute(`aria-owns`)||``].join(` `).split(/\s+/).filter(Boolean);for(let t of a){let n=e.ownerDocument.getElementById(t);n&&n.querySelectorAll(`[role="option"]`).forEach(i)}let o=[],s=new Set,c=!1;for(let e of n){let n=t(e.getAttribute(`aria-label`)||e.textContent),r=e.getAttribute(`data-value`)??e.getAttribute(`value`),i=r===null?n:r;if(!n&&!i)continue;let a=!i.trim()&&/^(select|choose|pick|--|please select)/i.test(n);e.getAttribute(`aria-selected`)===`true`&&!a&&(i.trim()||n)&&(c=!0);let l=`${i.trim().toLowerCase()}|${n.toLowerCase()}`;s.has(l)||(s.add(l),o.push({value:i,label:n||i}))}return{options:o,hasExistingValue:c}}function A(e){let n=new Map,r=[],i=0,a=0,o=()=>`cf_field_${++a}`,s=te(e),c=s.nativeControls,l=new Map,u=new Map,d=new Set,f=new Set;for(let e of s.listItems){let t=O(e);if(!t)continue;let i=[],a=[],s=[],c=[];if(t.rows.forEach((e,t)=>{let n=`r${t}`;e.cells.forEach((t,r)=>{let o=`${n}:c${r}`;i.push(t.element),f.add(t.element),s.push(o),c.push(n),a.push({value:o,label:`${e.rowLabel} :: ${t.colLabel}`})})}),i.length===0)continue;let l=o();t.mode===`aria`?n.set(l,{kind:`checkbox`,mode:`aria`,container:e,elements:i,optionValues:s,rowKeys:c}):n.set(l,{kind:`checkbox`,elements:i,optionValues:s,rowKeys:c}),r.push({fieldId:l,kind:`checkbox`,label:m(e),placeholder:``,name:``,id:e.id||``,autocomplete:``,ariaLabel:e.getAttribute(`aria-label`)||``,fieldsetLegend:_(e),nearbyText:v(e),maxLength:null,hasExistingValue:i.some(e=>t.mode===`aria`?e.getAttribute(`aria-checked`)===`true`:e.checked),isRequired:i.some(e=>e.getAttribute(`aria-required`)===`true`),options:a})}for(let e of c){if(e.tagName!==`INPUT`)continue;let t=e;if(t.disabled||t.readOnly||b(t)||f.has(t))continue;let n=(t.getAttribute(`type`)||`text`).toLowerCase();if(n===`radio`){let e=C(t,`radio`),n=l.get(e)??[];n.push(t),l.set(e,n)}else if(n===`checkbox`){let e=C(t,`checkbox`),n=u.get(e)??[];n.push(t),u.set(e,n)}}for(let e of c)if(!(`disabled`in e&&e.disabled)&&(e.tagName!==`INPUT`&&e.tagName!==`TEXTAREA`||!e.readOnly)){if(e.tagName===`INPUT`){let t=e,a=(t.getAttribute(`type`)||`text`).toLowerCase();if(a===`password`||t.autocomplete===`one-time-code`){b(t)||(i+=1);continue}if(a===`file`){if(!x(t))continue}else if(b(t))continue;if(a===`radio`){if(d.has(t))continue;let e=C(t,`radio`),i=l.get(e)??[t];i.forEach(e=>d.add(e));let a=o();n.set(a,{kind:`radio`,elements:i});let s=i.map(e=>({value:e.value,label:g(e)})),c=i[0]??t;r.push({fieldId:a,kind:`radio`,label:w(i,p(c)),placeholder:``,name:c.name||``,id:c.id||``,autocomplete:``,ariaLabel:c.getAttribute(`aria-label`)||``,fieldsetLegend:_(c),nearbyText:v(c),maxLength:null,hasExistingValue:i.some(e=>e.checked),isRequired:i.some(e=>e.required),options:s});continue}if(a===`checkbox`){if(d.has(t)||f.has(t))continue;let e=C(t,`checkbox`),i=u.get(e)??[t];i.forEach(e=>d.add(e));let a=o();n.set(a,{kind:`checkbox`,elements:i});let s=i.map(e=>({value:e.value||`on`,label:g(e)})),c=i[0]??t,l=i.length>1?w(i,p(c)):g(c)||p(c);r.push({fieldId:a,kind:`checkbox`,label:l,placeholder:``,name:c.name||``,id:c.id||``,autocomplete:``,ariaLabel:c.getAttribute(`aria-label`)||``,fieldsetLegend:_(c),nearbyText:v(c),maxLength:null,hasExistingValue:i.some(e=>e.checked),isRequired:i.some(e=>e.required),options:s});continue}if(a===`text`&&ee(t))continue;let s=S(t);if(!s)continue;let c=o();n.set(c,s===`file`?{kind:`file`,element:t}:{kind:s,element:t}),r.push({fieldId:c,kind:s,label:p(t),placeholder:t.placeholder||``,name:t.name||``,id:t.id||``,autocomplete:t.autocomplete||``,ariaLabel:t.getAttribute(`aria-label`)||``,fieldsetLegend:_(t),nearbyText:v(t),maxLength:t.maxLength>0?t.maxLength:null,hasExistingValue:s===`file`?(t.files?.length??0)>0:t.value.trim().length>0,isRequired:t.required,options:[]})}else if(!b(e)){if(e.tagName===`TEXTAREA`){let t=e,i=o();n.set(i,{kind:`textarea`,element:t}),r.push({fieldId:i,kind:`textarea`,label:p(t),placeholder:t.placeholder||``,name:t.name||``,id:t.id||``,autocomplete:t.autocomplete||``,ariaLabel:t.getAttribute(`aria-label`)||``,fieldsetLegend:_(t),nearbyText:v(t),maxLength:t.maxLength>0?t.maxLength:null,hasExistingValue:t.value.trim().length>0,isRequired:t.required,options:[]})}else if(e.tagName===`SELECT`){let t=e,i=o();n.set(i,{kind:`select`,element:t});let a=Array.from(t.options).map(e=>({value:e.value,label:(e.textContent??``).replace(/\s+/g,` `).trim()}));r.push({fieldId:i,kind:`select`,label:p(t),placeholder:``,name:t.name||``,id:t.id||``,autocomplete:t.autocomplete||``,ariaLabel:t.getAttribute(`aria-label`)||``,fieldsetLegend:_(t),nearbyText:v(t),maxLength:null,hasExistingValue:T(t),isRequired:t.required,options:a})}}}for(let e of s.ariaRadioGroups){if(b(e)||E(e)||e.querySelector(`input[type="radio"]`))continue;let t=Array.from(e.querySelectorAll(`[role="radio"]`)).filter(e=>!b(e)&&!E(e));if(t.length===0)continue;let i=o();n.set(i,{kind:`radio`,mode:`aria`,container:e,elements:t});let a=t.map(e=>{let t=h(e);return{value:e.getAttribute(`data-value`)||t,label:t}});r.push({fieldId:i,kind:`radio`,label:w(t,m(e)),placeholder:``,name:e.getAttribute(`name`)||``,id:e.id||``,autocomplete:``,ariaLabel:e.getAttribute(`aria-label`)||``,fieldsetLegend:_(e),nearbyText:v(e),maxLength:null,hasExistingValue:t.some(e=>e.getAttribute(`aria-checked`)===`true`),isRequired:e.getAttribute(`aria-required`)===`true`,options:a})}let y=new Map;for(let t of s.ariaCheckboxes){if(b(t)||E(t)||f.has(t)||t.querySelector(`input[type="checkbox"]`))continue;let n=t.closest(`[role="group"], [role="list"], [role="listitem"], fieldset`)??t,r=Array.from(e.querySelectorAll(`[role="listitem"], [role="group"], [role="list"]`)),i=n===t?`aria-cb-single-${y.size}`:`aria-cb-group-${r.indexOf(n)}`,a=y.get(i);a?a.items.push(t):y.set(i,{container:n,items:[t]})}for(let e of y.values()){let t=o();n.set(t,{kind:`checkbox`,mode:`aria`,container:e.container,elements:e.items});let i=e.items.map(e=>{let t=h(e);return{value:e.getAttribute(`data-answer-value`)||e.getAttribute(`data-value`)||t||`on`,label:t}}),a=e.items[0],s=e.items.length>1?w(e.items,m(e.container)):h(a)||m(e.container);r.push({fieldId:t,kind:`checkbox`,label:s,placeholder:``,name:``,id:e.container.id||a.id||``,autocomplete:``,ariaLabel:e.container.getAttribute(`aria-label`)||a.getAttribute(`aria-label`)||``,fieldsetLegend:_(e.container),nearbyText:v(e.container),maxLength:null,hasExistingValue:e.items.some(e=>e.getAttribute(`aria-checked`)===`true`),isRequired:e.container.getAttribute(`aria-required`)===`true`,options:i})}for(let e of s.ariaListboxes){if(b(e)||E(e)||e.querySelector(`select`)||e.parentElement?.closest(`[role="listbox"]`))continue;let{options:t,hasExistingValue:i}=k(e);if(t.length===0)continue;let a=o();n.set(a,{kind:`select`,mode:`aria`,element:e}),r.push({fieldId:a,kind:`select`,label:m(e),placeholder:``,name:``,id:e.id||``,autocomplete:``,ariaLabel:e.getAttribute(`aria-label`)||``,fieldsetLegend:_(e),nearbyText:v(e),maxLength:null,hasExistingValue:i,isRequired:e.getAttribute(`aria-required`)===`true`,options:t})}for(let e of s.listItems){if(b(e)||e.querySelector(`input[type="file"]`))continue;let i=Array.from(e.querySelectorAll(`[role="button"], button`)).find(e=>!b(e)&&/^\s*add\s+file\s*$/i.test(t(e.getAttribute(`aria-label`)||e.textContent)));if(!i)continue;let a=o();n.set(a,{kind:`file`,mode:`aria_upload`,element:i}),r.push({fieldId:a,kind:`file`,label:m(e),placeholder:``,name:``,id:e.id||``,autocomplete:``,ariaLabel:i.getAttribute(`aria-label`)||``,fieldsetLegend:_(e),nearbyText:v(e),maxLength:null,hasExistingValue:!1,isRequired:/\*/.test(e.querySelector(`[role="heading"]`)?.textContent??``),options:[]})}return{domain:e.location?.hostname||``,fields:r,skippedSensitiveCount:i,inaccessibleFrameCount:s.inaccessibleFrameCount,registry:n}}function j(e){let t=e.ownerDocument.defaultView,n;n=e.tagName===`INPUT`?(t?.HTMLInputElement??HTMLInputElement).prototype:e.tagName===`TEXTAREA`?(t?.HTMLTextAreaElement??HTMLTextAreaElement).prototype:(t?.HTMLSelectElement??HTMLSelectElement).prototype;let r=Object.getOwnPropertyDescriptor(n,`value`);return r?.set?t=>r.set.call(e,t):null}function re(e){let t=(e.ownerDocument.defaultView?.HTMLInputElement??HTMLInputElement).prototype,n=Object.getOwnPropertyDescriptor(t,`checked`);return n?.set?(e,t)=>n.set.call(e,t):null}function ie(e,t){e.dispatchEvent(new Event(`focus`,{bubbles:!0}));try{e.dispatchEvent(new InputEvent(`input`,{bubbles:!0,cancelable:!0,data:t,inputType:`insertText`}))}catch{e.dispatchEvent(new Event(`input`,{bubbles:!0}))}e.dispatchEvent(new Event(`change`,{bubbles:!0})),e.dispatchEvent(new Event(`blur`,{bubbles:!0}))}function M(e){try{e.dispatchEvent(new MouseEvent(`mousedown`,{bubbles:!0,cancelable:!0})),e.dispatchEvent(new MouseEvent(`mouseup`,{bubbles:!0,cancelable:!0}))}catch{}e.click()}function N(e,t){let n=e.value,r=j(e);r?r(t):e.value=t;let i=e._valueTracker;i&&i.setValue(n),ie(e,t)}function P(e,t){let n=Array.from(e.options).find(e=>e.value===t);if(!n)return!1;let r=e.value,i=j(e);if(i?i(t):e.value=t,n.selected=!0,e.value!==t)return!1;let a=e._valueTracker;return a&&a.setValue(r),e.dispatchEvent(new Event(`input`,{bubbles:!0})),e.dispatchEvent(new Event(`change`,{bubbles:!0})),e.dispatchEvent(new Event(`blur`,{bubbles:!0})),!0}function F(e,t){if(e.checked===t)return;let n=e.checked,r=re(e);if(e.click(),e.checked!==t){r?r(e,t):e.checked=t;let i=e._valueTracker;i&&i.setValue(String(n)),e.dispatchEvent(new Event(`change`,{bubbles:!0}))}}function I(e){return e.getAttribute(`aria-checked`)===`true`}function L(e,t){I(e)!==t&&M(e)}function ae(e){let t=h(e);return e.getAttribute(`data-value`)||t}function oe(e){let t=h(e);return e.getAttribute(`data-answer-value`)||e.getAttribute(`data-value`)||t||`on`}function R(e){let t=e;for(;t&&t.nodeType===Node.ELEMENT_NODE;){if(t.hasAttribute(`hidden`)||t.getAttribute(`aria-hidden`)===`true`)return!1;let e=t.ownerDocument.defaultView?.getComputedStyle(t);if(e&&(e.display===`none`||e.visibility===`hidden`))return!1;t=t.parentElement}return!0}function se(e){let t=[],n=new Set,r=e=>{n.has(e)||(n.add(e),t.push(e))},i=e.ownerDocument;e.querySelectorAll(`[role="option"]`).forEach(r);let a=[e.getAttribute(`aria-controls`)||``,e.getAttribute(`aria-owns`)||``].join(` `).split(/\s+/).filter(Boolean);for(let e of a)i.getElementById(e)?.querySelectorAll(`[role="option"]`).forEach(r);return i.querySelectorAll(`[role="listbox"] [role="option"], [role="menu"] [role="option"]`).forEach(t=>{let n=t.closest(`[role="listbox"]`);n&&n!==e||R(t)&&r(t)}),t}function z(e,n){let r=se(e),i=n.trim().toLowerCase(),a=e=>{let n=(e.getAttribute(`data-value`)??e.getAttribute(`value`)??``).trim().toLowerCase(),r=t(e.getAttribute(`aria-label`)||e.textContent).toLowerCase();return n!==``&&n===i||i===``&&n===``||r===i};return r.find(e=>R(e)&&a(e))||(r.find(a)??null)}function B(e){let n=Array.from(e.querySelectorAll(`[role="option"]`)).find(e=>e.getAttribute(`aria-selected`)===`true`);if(n){let e=t(n.getAttribute(`aria-label`)||n.textContent),r=n.getAttribute(`data-value`)??n.getAttribute(`value`)??e;return{hasSelection:!(!r.trim()&&/^(select|choose|pick|--|please select)/i.test(e))&&!!(r.trim()||e),value:r,label:e}}return{hasSelection:!1,value:``,label:``}}function V(e){return new Promise(t=>{setTimeout(t,e)})}function H(e,t,n){if(t.getAttribute(`aria-selected`)===`true`)return!0;let r=B(e);return r.value.trim().toLowerCase()===n.trim().toLowerCase()||r.label.trim().toLowerCase()===n.trim().toLowerCase()}function U(e,t){e.getAttribute(`aria-expanded`)!==`true`&&M(e);let n=z(e,t);return n?(typeof n.scrollIntoView==`function`&&n.scrollIntoView({block:`nearest`}),M(n),H(e,n,t)):!1}async function W(e,t){e.getAttribute(`aria-expanded`)!==`true`&&(M(e),await V(60));let n=z(e,t);if(!n)for(let r=0;r<3&&!n;r++)await V(50),n=z(e,t);return n?(typeof n.scrollIntoView==`function`&&n.scrollIntoView({block:`nearest`}),M(n),await V(60),H(e,n,t)):(e.getAttribute(`aria-expanded`)===`true`&&M(e),!1)}function G(e,t){if(!t||t.bytes.length===0)return{fieldId:``,status:`manual_required`,reason:`Manual resume upload required. Save a PDF in Resume Management or select a file manually.`};if(typeof DataTransfer>`u`||typeof File>`u`)return{fieldId:``,status:`manual_required`,reason:`Manual resume upload required.`};try{let n=new File([new Uint8Array(t.bytes)],t.fileName,{type:t.mimeType||`application/pdf`}),r=new DataTransfer;return r.items.add(n),e.files=r.files,e.dispatchEvent(new Event(`input`,{bubbles:!0})),e.dispatchEvent(new Event(`change`,{bubbles:!0})),e.files&&e.files.length===1&&e.files[0]?.name===t.fileName?{fieldId:``,status:`filled`}:{fieldId:``,status:`manual_required`,reason:`Manual resume upload required.`}}catch{return{fieldId:``,status:`manual_required`,reason:`Manual resume upload required.`}}}function K(e,t){if(e.kind===`file`){if(e.mode===`aria_upload`)return{fieldId:t.fieldId,status:`manual_required`,reason:`Manual upload required — click "Add File" directly on Google Forms to attach your resume.`};let n=e.element;return(n.files?.length??0)>0&&!t.overwriteExisting?{fieldId:t.fieldId,status:`preserved`}:{...G(n,t.resumeFile),fieldId:t.fieldId}}if(e.kind===`select`){if(e.mode===`aria`){if(B(e.element).hasSelection&&!t.overwriteExisting)return{fieldId:t.fieldId,status:`preserved`};let n=t.selectedOptionValues?.[0];return n?U(e.element,n)?{fieldId:t.fieldId,status:`filled`}:{fieldId:t.fieldId,status:`no_matching_option`,reason:`Selected dropdown option could not be applied`}:{fieldId:t.fieldId,status:`no_matching_option`,reason:`No matching option found in dropdown`}}let n=e.element;if(n.selectedIndex>0&&n.value.trim()&&!t.overwriteExisting)return{fieldId:t.fieldId,status:`preserved`};let r=t.selectedOptionValues?.[0];return r?P(n,r)?{fieldId:t.fieldId,status:`filled`}:{fieldId:t.fieldId,status:`no_matching_option`,reason:`Selected option could not be applied`}:{fieldId:t.fieldId,status:`no_matching_option`,reason:`No matching option found in dropdown`}}if(e.kind===`radio`){if(e.mode===`aria`){if(e.elements.some(e=>I(e))&&!t.overwriteExisting)return{fieldId:t.fieldId,status:`preserved`};let n=t.selectedOptionValues?.[0];if(!n)return{fieldId:t.fieldId,status:`no_matching_option`,reason:`No matching radio option found`};let r=e.elements.find(e=>ae(e)===n);return r?(L(r,!0),I(r)?{fieldId:t.fieldId,status:`filled`}:{fieldId:t.fieldId,status:`failed`,reason:`Radio selection failed`}):{fieldId:t.fieldId,status:`no_matching_option`,reason:`Radio option no longer present`}}if(e.elements.some(e=>e.checked)&&!t.overwriteExisting)return{fieldId:t.fieldId,status:`preserved`};let n=t.selectedOptionValues?.[0];if(!n)return{fieldId:t.fieldId,status:`no_matching_option`,reason:`No matching radio option found`};let r=e.elements.find(e=>e.value===n);return r?(F(r,!0),r.checked?{fieldId:t.fieldId,status:`filled`}:{fieldId:t.fieldId,status:`failed`,reason:`Radio selection failed`}):{fieldId:t.fieldId,status:`no_matching_option`,reason:`Radio option no longer present`}}if(e.kind===`checkbox`){let n=e.mode===`aria`,r=e=>n?I(e):e.checked,i=(e,t)=>{n?L(e,t):F(e,t)},a=new Set(t.selectedOptionValues??[]),o=!!(e.optionValues&&e.rowKeys);if(!o&&e.elements.some(r)&&!t.overwriteExisting)return{fieldId:t.fieldId,status:`preserved`};if(a.size===0)return{fieldId:t.fieldId,status:`no_matching_option`,reason:`No matching checkbox options found`};let s=new Set;o&&e.rowKeys&&!t.overwriteExisting&&e.elements.forEach((t,n)=>{if(r(t)){let t=e.rowKeys?.[n];t&&s.add(t)}});let c=!1,l=!1;return e.elements.forEach((u,d)=>{let f=e.rowKeys?.[d];if(o&&f&&s.has(f)){l=!0;return}let p=e.optionValues?.[d]??(n?oe(u):u.value||`on`);a.has(p)?(i(u,!0),r(u)&&(c=!0)):t.overwriteExisting&&r(u)&&i(u,!1)}),c?{fieldId:t.fieldId,status:`filled`}:l?{fieldId:t.fieldId,status:`preserved`}:{fieldId:t.fieldId,status:`no_matching_option`,reason:`Checkbox options did not match`}}if(!(`element`in e))return{fieldId:t.fieldId,status:`failed`,reason:`Unsupported control group`};let n=e.element;return n.value.trim().length>0&&!t.overwriteExisting?{fieldId:t.fieldId,status:`preserved`}:(N(n,t.value),{fieldId:t.fieldId,status:`filled`})}async function ce(e,t){if(e.kind===`select`&&e.mode===`aria`){if(B(e.element).hasSelection&&!t.overwriteExisting)return{fieldId:t.fieldId,status:`preserved`};let n=t.selectedOptionValues?.[0];return n?await W(e.element,n)?{fieldId:t.fieldId,status:`filled`}:{fieldId:t.fieldId,status:`no_matching_option`,reason:`Selected dropdown option could not be applied`}:{fieldId:t.fieldId,status:`no_matching_option`,reason:`No matching option found in dropdown`}}return K(e,t)}function q(e,t){if(!(`element`in t)){let n=t.mode===`aria`;return{fieldId:e,kind:t.kind,mode:n?`aria`:`native`,items:t.elements.map((e,t)=>({index:t,previousChecked:n?I(e):e.checked,appliedChecked:n?I(e):e.checked}))}}if(t.kind===`file`)return{fieldId:e,kind:`file`,appliedFileName:``};if(t.kind===`select`){if(t.mode===`aria`){let n=B(t.element);return{fieldId:e,kind:`aria_select`,previousValue:n.hasSelection?n.value:``,appliedValue:n.hasSelection?n.value:``}}let n=t.element;return{fieldId:e,kind:`select`,previousValue:n.value,appliedValue:n.value}}let n=t.element;return{fieldId:e,kind:t.kind===`textarea`?`textarea`:`text`,previousValue:n.value,appliedValue:n.value}}function J(e,t){if(!(`element`in t)){if(e.kind===`radio`||e.kind===`checkbox`){let n=t.mode===`aria`;return{...e,items:e.items.map(e=>{let r=t.elements[e.index],i=r?n?I(r):r.checked:e.appliedChecked;return{...e,appliedChecked:i}})}}return e}if(e.kind===`file`&&t.kind===`file`){let n=t.element;return{...e,appliedFileName:n.files?.[0]?.name??``}}if(e.kind===`aria_select`&&t.kind===`select`&&t.mode===`aria`){let n=B(t.element);return{...e,appliedValue:n.hasSelection?n.value:``}}return e.kind===`select`&&t.kind===`select`&&t.mode!==`aria`||e.kind===`text`||e.kind===`textarea`?{...e,appliedValue:t.element.value}:e}function le(e){let t=e.closest(`[role="listitem"]`);if(!t)return!1;let n=Array.from(t.querySelectorAll(`[role="button"], button`)).find(e=>/clear selection/i.test(e.textContent??``));return n?(M(n),!0):!1}function Y(e,t){if(!(`element`in t)){if(e.kind!==`radio`&&e.kind!==`checkbox`)return`skipped`;let n=t.mode===`aria`;if(e.items.some(e=>{let r=t.elements[e.index];return r?(n?I(r):r.checked)!==e.appliedChecked:!1}))return`preserved`;if(n&&e.kind===`radio`){let n=e.items.find(e=>e.previousChecked);if(n){let e=t.elements[n.index];e&&L(e,!0)}else if(!le(t.container))for(let e of t.elements)I(e)&&(e.setAttribute(`aria-checked`,`false`),e.setAttribute(`tabindex`,`-1`));return`restored`}let r=[...e.items].sort((e,t)=>Number(t.previousChecked)-Number(e.previousChecked));for(let e of r){let r=t.elements[e.index];r&&(n?L(r,e.previousChecked):F(r,e.previousChecked))}return`restored`}if(e.kind===`file`&&t.kind===`file`&&t.mode!==`aria_upload`){let n=t.element,r=n.files?.[0]?.name??``;return r&&r!==e.appliedFileName?`preserved`:typeof DataTransfer<`u`?(n.files=new DataTransfer().files,n.dispatchEvent(new Event(`change`,{bubbles:!0})),`restored`):`skipped`}if(e.kind===`select`&&t.kind===`select`&&t.mode!==`aria`){let n=t.element;return n.value===e.appliedValue?(P(n,e.previousValue),`restored`):`preserved`}if(e.kind===`text`||e.kind===`textarea`){let n=t.element;return n.value===e.appliedValue?(N(n,e.previousValue),`restored`):`preserved`}return`skipped`}function ue(e,t){let n=0,r=0;for(let i of e){let e=t.get(i.fieldId);if(!e)continue;if(i.kind===`aria_select`&&e.kind===`select`&&e.mode===`aria`){let t=B(e.element);if((t.hasSelection?t.value:``)!==i.appliedValue){r+=1;continue}U(e.element,i.previousValue),n+=1;continue}let a=Y(i,e);a===`restored`?n+=1:a===`preserved`&&(r+=1)}return{ok:!0,restoredCount:n,preservedUserEditCount:r,canUndo:!1}}async function de(e,t){let n=0,r=0;for(let i of e){let e=t.get(i.fieldId);if(!e)continue;if(i.kind===`aria_select`&&e.kind===`select`&&e.mode===`aria`){let t=B(e.element);if((t.hasSelection?t.value:``)!==i.appliedValue){r+=1;continue}await W(e.element,i.previousValue),n+=1;continue}let a=Y(i,e);a===`restored`?n+=1:a===`preserved`&&(r+=1)}return{ok:!0,restoredCount:n,preservedUserEditCount:r,canUndo:!1}}var X=`campusfill-floating-host`,Z=`
  :host {
    all: initial;
    position: fixed;
    top: 16px;
    right: 16px;
    z-index: 2147483647;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    color: #f8fafc;
    pointer-events: auto;
  }
  *, *::before, *::after {
    box-sizing: border-box;
  }
  .card {
    width: 326px;
    max-width: calc(100vw - 24px);
    background: #0f172a;
    border: 1px solid #334155;
    border-radius: 12px;
    box-shadow: 0 18px 40px rgba(2, 6, 23, 0.55);
    overflow: hidden;
    font-size: 13px;
    line-height: 1.4;
    animation: cfSlideIn 160ms ease-out;
  }
  @keyframes cfSlideIn {
    from { opacity: 0; transform: translateY(-6px) scale(0.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 12px;
    background: #1e293b;
    border-bottom: 1px solid #334155;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    font-size: 13.5px;
    color: #f8fafc;
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 999px;
    background: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25);
    flex-shrink: 0;
  }
  .headerActions {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .iconBtn {
    background: transparent;
    border: 1px solid transparent;
    color: #94a3b8;
    border-radius: 6px;
    width: 24px;
    height: 24px;
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .iconBtn:hover {
    color: #f8fafc;
    background: #334155;
  }
  .body {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .metricsRow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .badge {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    background: rgba(37, 99, 235, 0.2);
    color: #93c5fd;
    border: 1px solid rgba(59, 130, 246, 0.35);
  }
  .badgeGreen {
    background: rgba(22, 163, 74, 0.2);
    color: #86efac;
    border-color: rgba(34, 197, 94, 0.35);
  }
  .subMeta {
    font-size: 11.5px;
    color: #94a3b8;
  }
  .actionRow {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .btn {
    border: 1px solid #334155;
    background: #1e293b;
    color: #e2e8f0;
    border-radius: 8px;
    padding: 7px 11px;
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .btn:hover:not(:disabled) {
    background: #334155;
    border-color: #475569;
  }
  .btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .btnPrimary {
    background: #2563eb;
    border-color: #3b82f6;
    color: #ffffff;
    font-weight: 600;
    flex: 1 1 auto;
  }
  .btnPrimary:hover:not(:disabled) {
    background: #1d4ed8;
  }
  .btnAi {
    background: rgba(16, 185, 129, 0.16);
    border-color: rgba(16, 185, 129, 0.4);
    color: #6ee7b7;
  }
  .btnAi:hover:not(:disabled) {
    background: rgba(16, 185, 129, 0.28);
  }
  .aiList {
    max-height: 155px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-right: 2px;
  }
  .aiItem {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 8px;
    padding: 7px 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .aiItemHead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .aiLabel {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 500;
    color: #f1f5f9;
    min-width: 0;
    cursor: pointer;
  }
  .aiLabelText {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .aiInput {
    width: 100%;
    padding: 4px 7px;
    border-radius: 6px;
    border: 1px solid #475569;
    background: #0f172a;
    color: #f8fafc;
    font-size: 12px;
  }
  .status {
    font-size: 12px;
    padding: 6px 8px;
    border-radius: 8px;
    border: 1px solid #334155;
    background: #1e293b;
    color: #cbd5e1;
  }
  .statusSuccess {
    border-color: rgba(34, 197, 94, 0.4);
    background: rgba(22, 163, 74, 0.14);
    color: #bbf7d0;
  }
  .statusWarning {
    border-color: rgba(245, 158, 11, 0.4);
    background: rgba(245, 158, 11, 0.14);
    color: #fde68a;
  }
  .statusDanger {
    border-color: rgba(239, 68, 68, 0.4);
    background: rgba(239, 68, 68, 0.14);
    color: #fecaca;
  }
  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 4px;
    border-top: 1px solid #1e293b;
  }
  .checkRow {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: #94a3b8;
    cursor: pointer;
  }
  .linkBtn {
    background: none;
    border: none;
    color: #93c5fd;
    font-size: 11.5px;
    cursor: pointer;
    padding: 2px 4px;
  }
  .linkBtn:hover {
    text-decoration: underline;
  }
  .pillBtn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 13px;
    border-radius: 999px;
    border: 1px solid #3b82f6;
    background: #0f172a;
    color: #f8fafc;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 10px 26px rgba(2, 6, 23, 0.48);
  }
  .pillBtn:hover {
    background: #1e293b;
  }
`,fe=class{doc;callbacks;host=null;shadow=null;plan=null;allFields=[];state={minimized:!1,overwriteExisting:!1,filling:!1,resolvingAi:!1,canUndo:!1,statusMessage:``,statusTone:`neutral`,aiSuggestions:[],selectedAiIds:new Set,aiValueOverrides:{},aiAttempted:!1};constructor(e,t){this.doc=e,this.callbacks=t}updatePlan(e,t,n,r){this.plan=e,this.allFields=t,this.state.canUndo=n,r&&(this.state.aiSuggestions=[],this.state.selectedAiIds=new Set,this.state.aiValueOverrides={},this.state.aiAttempted=!1,this.state.statusMessage=``,this.state.statusTone=`neutral`),e.shouldShowPopup?(this.ensureMounted(),this.render()):this.unmount()}applyAiResult(e,t){this.state.resolvingAi=!1,this.state.aiAttempted=!0,this.state.aiSuggestions=e,this.state.selectedAiIds=new Set(e.map(e=>e.fieldId)),this.state.aiValueOverrides={},e.length>0?(this.state.statusTone=`success`,this.state.statusMessage=`AI resolved ${e.length} unmatched field(s) (${t}).`):(this.state.statusTone=`neutral`,this.state.statusMessage=`AI found no extra matches in your profile.`),this.render()}setAiLoading(e,t){this.state.resolvingAi=e,t?(this.state.aiAttempted=!0,this.state.statusTone=`danger`,this.state.statusMessage=t):e&&(this.state.statusTone=`neutral`,this.state.statusMessage=`AI is analyzing unmatched questions...`),this.render()}unmount(){this.host&&(this.host.remove(),this.host=null,this.shadow=null)}ensureMounted(){let e=this.doc.getElementById(X);if(e&&e.shadowRoot){this.host=e,this.shadow=e.shadowRoot;return}let t=this.doc.documentElement||this.doc.body;if(!t)return;let n=this.doc.createElement(`div`);n.id=X;let r=n.attachShadow({mode:`open`});t.appendChild(n),this.host=n,this.shadow=r}render(){if(!this.shadow||!this.plan)return;let e=this.shadow,t=this.plan;e.replaceChildren();let n=this.doc.createElement(`style`);n.textContent=Z,e.appendChild(n);let r=this.buildSelectedAiOperations(),i=t.highOperations.length+r.length;if(this.state.minimized){let t=this.doc.createElement(`button`);t.type=`button`,t.className=`pillBtn`,t.title=`Expand CampusFill Autofill`;let n=this.doc.createElement(`span`);n.className=`dot`;let r=this.doc.createElement(`span`);r.textContent=i>0?`CampusFill · ${i}`:`CampusFill`,t.append(n,r),t.addEventListener(`click`,()=>{this.state.minimized=!1,this.render()}),e.appendChild(t);return}let a=this.doc.createElement(`div`);a.className=`card`,a.setAttribute(`role`,`dialog`),a.setAttribute(`aria-label`,`CampusFill Autofill Assistant`);let o=this.doc.createElement(`div`);o.className=`header`;let s=this.doc.createElement(`div`);s.className=`brand`;let c=this.doc.createElement(`span`);c.className=`dot`;let l=this.doc.createElement(`span`);l.textContent=`CampusFill`,s.append(c,l);let u=this.doc.createElement(`div`);u.className=`headerActions`;let d=this.doc.createElement(`button`);d.type=`button`,d.className=`iconBtn`,d.title=`Minimize`,d.setAttribute(`aria-label`,`Minimize CampusFill popup`),d.textContent=`−`,d.addEventListener(`click`,()=>{this.state.minimized=!0,this.render()});let f=this.doc.createElement(`button`);f.type=`button`,f.className=`iconBtn`,f.title=`Close for this page`,f.setAttribute(`aria-label`,`Close CampusFill popup`),f.textContent=`✕`,f.addEventListener(`click`,()=>{this.unmount(),this.callbacks.onDismissForPage()}),u.append(d,f),o.append(s,u),a.appendChild(o);let p=this.doc.createElement(`div`);p.className=`body`;let m=this.doc.createElement(`div`);m.className=`metricsRow`;let h=this.doc.createElement(`span`);h.className=`badge ${i>0?`badgeGreen`:``}`,h.textContent=t.profileReady?`${i} ready to fill`:`Setup needed`;let g=this.doc.createElement(`span`);g.className=`subMeta`;let _=Math.max(0,t.unmatchedCount-this.state.aiSuggestions.length);if(g.textContent=_>0?`${_} unmatched`:t.reviewCount>0?`${t.reviewCount} in popup review`:`Form detected`,m.append(h,g),p.appendChild(m),!t.profileReady){let t=this.doc.createElement(`div`);t.className=`status`,t.textContent=`Save your student profile in Profile Manager once to enable one-click autofill.`;let n=this.doc.createElement(`button`);n.type=`button`,n.className=`btn btnPrimary`,n.textContent=`Open Profile Manager`,n.addEventListener(`click`,()=>this.callbacks.onOpenOptions()),p.append(t,n),a.appendChild(p),e.appendChild(a);return}if(this.state.aiSuggestions.length>0){let e=this.doc.createElement(`div`);e.className=`aiList`;let t=new Map(this.allFields.map(e=>[e.fieldId,e]));for(let n of this.state.aiSuggestions){let r=t.get(n.fieldId);if(!r)continue;let i=this.doc.createElement(`div`);i.className=`aiItem`;let a=this.doc.createElement(`div`);a.className=`aiItemHead`;let o=this.doc.createElement(`label`);o.className=`aiLabel`;let s=this.doc.createElement(`input`);s.type=`checkbox`,s.checked=this.state.selectedAiIds.has(n.fieldId),s.addEventListener(`change`,()=>{s.checked?this.state.selectedAiIds.add(n.fieldId):this.state.selectedAiIds.delete(n.fieldId),this.render()});let c=this.doc.createElement(`span`);c.className=`aiLabelText`,c.textContent=r.label||r.name||`Field`,o.append(s,c);let l=this.doc.createElement(`span`);if(l.className=`badge badgeGreen`,l.textContent=`AI ${Math.round(n.confidence*100)}%`,a.append(o,l),i.appendChild(a),r.kind===`select`||r.kind===`radio`||r.kind===`checkbox`){let e=this.doc.createElement(`div`);e.className=`subMeta`,e.textContent=`Choice: ${n.value}`,i.appendChild(e)}else{let e=this.doc.createElement(`input`);e.type=`text`,e.className=`aiInput`,e.value=this.state.aiValueOverrides[n.fieldId]??n.value,e.addEventListener(`input`,()=>{this.state.aiValueOverrides[n.fieldId]=e.value}),i.appendChild(e)}e.appendChild(i)}p.appendChild(e)}if(this.state.statusMessage){let e=this.doc.createElement(`div`);e.className=`status ${this.state.statusTone===`success`?`statusSuccess`:this.state.statusTone===`warning`?`statusWarning`:this.state.statusTone===`danger`?`statusDanger`:``}`,e.textContent=this.state.statusMessage,p.appendChild(e)}let v=this.doc.createElement(`div`);v.className=`actionRow`;let y=this.doc.createElement(`button`);if(y.type=`button`,y.className=`btn btnPrimary`,y.disabled=this.state.filling||this.state.resolvingAi||i===0,y.textContent=this.state.filling?`Filling...`:`Autofill (${i})`,y.addEventListener(`click`,()=>{this.handleAutofillClick()}),v.appendChild(y),t.aiEnabled&&t.eligibleAiFields.length>0){let e=this.doc.createElement(`button`);e.type=`button`,e.className=`btn btnAi`,e.disabled=this.state.filling||this.state.resolvingAi,e.textContent=this.state.resolvingAi?`Thinking...`:this.state.aiAttempted?`Re-Ask AI`:`Ask AI (${t.eligibleAiFields.length})`,e.addEventListener(`click`,()=>{this.handleAskAiClick()}),v.appendChild(e)}if(this.state.canUndo){let e=this.doc.createElement(`button`);e.type=`button`,e.className=`btn`,e.disabled=this.state.filling||this.state.resolvingAi,e.textContent=`Undo`,e.addEventListener(`click`,()=>{this.handleUndoClick()}),v.appendChild(e)}p.appendChild(v);let b=this.doc.createElement(`div`);b.className=`footer`;let x=this.doc.createElement(`label`);x.className=`checkRow`;let S=this.doc.createElement(`input`);S.type=`checkbox`,S.checked=this.state.overwriteExisting,S.addEventListener(`change`,()=>{this.state.overwriteExisting=S.checked});let C=this.doc.createElement(`span`);C.textContent=`Overwrite filled`,x.append(S,C);let w=this.doc.createElement(`div`);if(!t.aiEnabled&&t.eligibleAiFields.length>0){let e=this.doc.createElement(`button`);e.type=`button`,e.className=`linkBtn`,e.textContent=`Setup AI`,e.addEventListener(`click`,()=>this.callbacks.onOpenOptions(`#backup`)),w.appendChild(e)}let T=this.doc.createElement(`button`);T.type=`button`,T.className=`linkBtn`,T.textContent=`Profile`,T.addEventListener(`click`,()=>this.callbacks.onOpenOptions()),w.appendChild(T),b.append(x,w),p.appendChild(b),a.appendChild(p),e.appendChild(a)}buildSelectedAiOperations(){if(!this.plan)return[];let e=new Map(this.allFields.map(e=>[e.fieldId,e])),t=[];for(let n of this.state.aiSuggestions){if(!this.state.selectedAiIds.has(n.fieldId))continue;let r=e.get(n.fieldId);if(!r)continue;let i=(this.state.aiValueOverrides[n.fieldId]??n.value).trim();(i||n.selectedOptionValues.length!==0)&&t.push({fieldId:n.fieldId,kind:r.kind,value:i,selectedOptionValues:n.selectedOptionValues.length>0?n.selectedOptionValues:void 0,overwriteExisting:this.state.overwriteExisting})}return t}async handleAutofillClick(){if(!this.plan)return;let e=this.plan.highOperations.map(e=>({...e,overwriteExisting:this.state.overwriteExisting})),t=new Set(e.map(e=>e.fieldId)),n=this.buildSelectedAiOperations().filter(e=>!t.has(e.fieldId)),r=[...e,...n];if(r.length!==0){this.state.filling=!0,this.render();try{let e=await this.callbacks.onAutofill(r,this.state.overwriteExisting);this.state.canUndo=e.canUndo;let t=e.outcomes.filter(e=>e.status===`filled`).length,n=e.outcomes.filter(e=>e.status===`manual_required`).length,i=e.outcomes.filter(e=>e.status===`preserved`).length;n>0?(this.state.statusTone=`warning`,this.state.statusMessage=`Filled ${t} field(s). Select resume PDF manually on the form.`):(this.state.statusTone=`success`,this.state.statusMessage=`Filled ${t} field(s)${i>0?`, kept ${i} existing`:``}.`)}catch(e){this.state.statusTone=`danger`,this.state.statusMessage=e instanceof Error?e.message:`Autofill failed.`}finally{this.state.filling=!1,this.render()}}}async handleAskAiClick(){if(this.plan&&this.plan.eligibleAiFields.length!==0){this.setAiLoading(!0);try{let e=await this.callbacks.onAskAi(this.plan.eligibleAiFields);this.applyAiResult(e.suggestions,e.modelUsed)}catch(e){this.setAiLoading(!1,e instanceof Error?e.message:`AI request failed.`)}}}async handleUndoClick(){this.state.filling=!0,this.render();try{let e=await this.callbacks.onUndo();this.state.canUndo=e.canUndo,this.state.statusTone=`neutral`,this.state.statusMessage=`Undone — restored ${e.restoredCount} field(s).`}catch(e){this.state.statusTone=`danger`,this.state.statusMessage=e instanceof Error?e.message:`Undo failed.`}finally{this.state.filling=!1,this.render()}}};function Q(e=document){let t={registry:new Map,snapshots:[]};return{scan:()=>{let n=A(e);return t.registry=n.registry,{ok:!0,domain:n.domain,fields:n.fields,skippedSensitiveCount:n.skippedSensitiveCount,inaccessibleFrameCount:n.inaccessibleFrameCount}},fill:e=>{let n=[],r=[];for(let i of e){let e=t.registry.get(i.fieldId);if(!e){n.push({fieldId:i.fieldId,status:`failed`,reason:`Field is no longer present on the page. Re-scan the form.`});continue}let a=q(i.fieldId,e),o=K(e,i);n.push(o),o.status===`filled`&&r.push(J(a,e))}return r.length>0&&(t.snapshots=r),{ok:!0,outcomes:n,canUndo:t.snapshots.length>0}},fillAsync:async e=>{let n=[],r=[];for(let i of e){let e=t.registry.get(i.fieldId);if(!e){n.push({fieldId:i.fieldId,status:`failed`,reason:`Field is no longer present on the page. Re-scan the form.`});continue}let a=q(i.fieldId,e),o=await ce(e,i);n.push(o),o.status===`filled`&&r.push(J(a,e))}return r.length>0&&(t.snapshots=r),{ok:!0,outcomes:n,canUndo:t.snapshots.length>0}},undo:()=>{let e=ue(t.snapshots,t.registry);return t.snapshots=[],e},undoAsync:async()=>{let e=await de(t.snapshots,t.registry);return t.snapshots=[],e},hasSnapshot:()=>t.snapshots.length>0}}var $=`__campusfillContentInitialized`;function pe(){let e=globalThis;if(e[$])return;e[$]=!0;let t=Q(document);chrome.runtime.onMessage.addListener((e,n,r)=>{if(typeof e!=`object`||!e||!(`type`in e))return;let i=e;try{switch(i.type){case`CAMPUSFILL_PING`:return r({ok:!0,hasActiveSnapshot:t.hasSnapshot()}),!1;case`CAMPUSFILL_SCAN_FORM`:return r(t.scan()),!1;case`CAMPUSFILL_FILL_FIELDS`:return t.fillAsync(i.operations).then(r).catch(e=>{r({ok:!1,error:e instanceof Error?e.message:`Autofill failed on page`})}),!0;case`CAMPUSFILL_UNDO_FILL`:return t.undoAsync().then(r).catch(e=>{r({ok:!1,error:e instanceof Error?e.message:`Undo failed on page`})}),!0;default:return}}catch(e){return r({ok:!1,error:e instanceof Error?e.message:`Unexpected content script error`}),!1}}),typeof window<`u`&&window===window.top&&chrome.runtime?.id&&me(t)}function me(e){let t=``,n=``,r=!1,i=null,a=!1,o=0,s=()=>`${location.origin}${location.pathname}`,c=new fe(document,{onAutofill:async t=>{r=!0;try{let n=await e.fillAsync(t);return n.ok&&chrome.runtime.sendMessage({type:`CAMPUSFILL_UPDATE_BADGE`,text:`✓`,color:`#16a34a`}).catch(()=>{}),{outcomes:n.outcomes,canUndo:n.canUndo}}finally{setTimeout(()=>{r=!1},400)}},onAskAi:async e=>{let t=await chrome.runtime.sendMessage({type:`CAMPUSFILL_RESOLVE_FIELDS_WITH_AI`,fields:e});if(!t||!t.ok)throw Error(t?.error||`AI fallback failed.`);return{suggestions:t.suggestions,modelUsed:t.modelUsed}},onUndo:async()=>{r=!0;try{let t=await e.undoAsync();return chrome.runtime.sendMessage({type:`CAMPUSFILL_UPDATE_BADGE`,text:``,color:`#2563eb`}).catch(()=>{}),{restoredCount:t.restoredCount,canUndo:t.canUndo}}finally{setTimeout(()=>{r=!1},400)}},onOpenOptions:e=>{chrome.runtime.sendMessage({type:`CAMPUSFILL_OPEN_OPTIONS`,hash:e}).catch(()=>{})},onDismissForPage:()=>{t=s()}}),l=()=>{!a&&document.body&&typeof MutationObserver<`u`&&(a=!0,new MutationObserver(()=>{r||t===s()||(i!==null&&window.clearTimeout(i),i=window.setTimeout(()=>{u()},750))}).observe(document.body,{childList:!0,subtree:!0}))},u=async()=>{if(r||t===s())return;let i=++o,a=e.scan();if(a.fields.length===0){n&&(n=``,c.unmount(),chrome.runtime.sendMessage({type:`CAMPUSFILL_UPDATE_BADGE`,text:``,color:`#2563eb`}).catch(()=>{}));return}let u=`${s()}::${a.fields.map(e=>`${e.fieldId}:${e.kind}:${e.label}`).join(`|`)}`;if(u!==n)try{let r=await chrome.runtime.sendMessage({type:`CAMPUSFILL_BUILD_PAGE_PLAN`,fields:a.fields,skippedSensitiveCount:a.skippedSensitiveCount,pageUrl:location.href,pageTitle:document.title});if(i!==o||t===s()||!r||!r.ok)return;if(n=u,r.isRegistrationForm&&l(),c.updatePlan(r,a.fields,e.hasSnapshot(),!0),r.shouldShowPopup&&r.autoRunAi&&r.eligibleAiFields.length>0){c.setAiLoading(!0);try{let e=await chrome.runtime.sendMessage({type:`CAMPUSFILL_RESOLVE_FIELDS_WITH_AI`,fields:r.eligibleAiFields});if(i!==o||!r.shouldShowPopup)return;e&&e.ok?c.applyAiResult(e.suggestions,e.modelUsed):c.setAiLoading(!1,e?.error||`AI fallback failed.`)}catch(e){i===o&&c.setAiLoading(!1,e instanceof Error?e.message:`AI fallback failed.`)}}}catch{}};window.setTimeout(()=>void u(),450),window.setTimeout(()=>void u(),1600),window.addEventListener(`popstate`,()=>{n=``,window.setTimeout(()=>void u(),450)}),window.addEventListener(`hashchange`,()=>{n=``,window.setTimeout(()=>void u(),450)})}return typeof chrome<`u`&&chrome.runtime?.onMessage&&pe(),e.createContentSession=Q,e})({});