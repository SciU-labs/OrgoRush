import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ReasoningNameFragmentView} from '../../app/page.tsx';
import {reasoningFragmentId, type ReasoningVisualTarget} from '../../app/reasoning-visual-targets.ts';
import type {ReasoningNameFragment} from '../../app/reasoning-name-fragments.ts';

// Test-only harness: the name link carries the existing semantic identity and
// selects the same mapped target that an actual reconciled link would carry.
const reference:ReasoningNameFragment={text:'1',label:'reference',kind:'numbering',semanticId:'reference',atomIds:[7],
  controlPresentation:{category:'numbering-reference',level:'secondary',scopeId:'ring',scopeLabel:'Ring',positionLabel:'C1'}};
const primary:ReasoningNameFragment={text:'4',label:'written',kind:'numbering',semanticId:'written',atomIds:[8],
  controlPresentation:{category:'written-locant',level:'primary',scopeId:'ring',scopeLabel:'Ring',positionLabel:'C4'},additionalFragments:[reference]};
const target={stepNumber:'01',fragmentId:reasoningFragmentId('01',reference),atomIds:[7],bondIds:[[7,8] as [number,number]],locants:[[7,1] as [number,number]]};
function Harness(){const [selected,setSelected]=useState<string|null>(null);const [active,setActive]=useState<ReasoningVisualTarget|null>(null);
 return <><a href="#stage" id="test-name-link" onClick={e=>{e.preventDefault();setSelected('reference');setActive(target)}}>1</a>
  <div id="stage"><ReasoningNameFragmentView fragment={primary} stepNumber="01" selectedSemanticId={selected}
   selectedFragmentId={active?.fragmentId} visualTargets={{[target.fragmentId]:target}} onActivateTarget={setActive}/></div>
  <output id="test-target">{JSON.stringify(active)}</output></>}
export function mount(container:HTMLElement){const root=createRoot(container);root.render(<Harness/>);return root;}
