/**
 * Section II "battle screen": what each MBTI type wants to do versus what each Human Design type needs.
 * Ata's copy, moved here unchanged. Unknown types have no entry, so the battle is left out for them.
 */
export interface VsSide { header: string; items: string[] }

export const MBTI_VS: Record<string, VsSide> = {
  ENFP: { header: 'THE ENFP BRAIN WANTS TO', items: ['Initiate ideas from internal excitement', 'Jump between possibilities without waiting', 'Force momentum before the world responds'] },
  ENTP: { header: 'THE ENTP BRAIN WANTS TO', items: ['Debate every angle and prototype immediately', 'Challenge the system and rebuild it on the fly', 'Move before execution catches up with ideation'] },
  INFJ: { header: 'THE INFJ BRAIN WANTS TO', items: ['Execute the singular vision already fully formed', 'Guide others before being invited to', 'Control direction to eliminate wasted motion'] },
  INTJ: { header: 'THE INTJ BRAIN WANTS TO', items: ['Build the system according to internal strategy', 'Operate independently from conviction alone', 'Move on the plan without external confirmation'] },
  ENTJ: { header: 'THE ENTJ BRAIN WANTS TO', items: ['Lead and direct before being asked', 'Optimise every process and override slower paths', 'Initiate structural change from the top down'] },
  ESTJ: { header: 'THE ESTJ BRAIN WANTS TO', items: ['Implement proven protocols immediately', 'Control the process to ensure reliability', 'Initiate based on established responsibility'] },
  ENFJ: { header: 'THE ENFJ BRAIN WANTS TO', items: ['Inspire and mobilise people proactively', 'Initiate connection and guidance without invitation', 'Drive the group toward a shared vision'] },
  ESFJ: { header: 'THE ESFJ BRAIN WANTS TO', items: ['Serve and support before being asked', 'Initiate harmony and care in every setting', 'Create structure around others\' needs first'] },
  INTP: { header: 'THE INTP BRAIN WANTS TO', items: ['Map every variable before moving', 'Work alone inside the framework indefinitely', 'Withhold action until the logic is airtight'] },
  ISTP: { header: 'THE ISTP BRAIN WANTS TO', items: ['Take immediate hands-on action when curious', 'Solve alone using internal logic and observation', 'Disengage the moment the problem is solved'] },
  INFP: { header: 'THE INFP BRAIN WANTS TO', items: ['Act on deep personal values and inner vision', 'Initiate creative work aligned with identity', 'Pursue the ideal even when no one calls for it'] },
  ISFP: { header: 'THE ISFP BRAIN WANTS TO', items: ['Act on authentic impulses in the present moment', 'Create beauty and meaning without announcement', 'Move quietly based on internal feeling'] },
  ISTJ: { header: 'THE ISTJ BRAIN WANTS TO', items: ['Follow the tested protocol from prior experience', 'Complete every commitment regardless of energy', 'Initiate based on established duty and obligation'] },
  ISFJ: { header: 'THE ISFJ BRAIN WANTS TO', items: ['Fulfill care duties before being asked', 'Initiate protection and support for others', 'Stick to proven, reliable methods from memory'] },
  ESTP: { header: 'THE ESTP BRAIN WANTS TO', items: ['Act immediately on what is tangible and real', 'Jump into opportunity without overanalysing', 'Initiate bold moves in the current moment'] },
  ESFP: { header: 'THE ESFP BRAIN WANTS TO', items: ['Dive into joyful action right now', 'Initiate spontaneous experiences without planning', 'Move fast and adapt to what comes'] },
}

export const HD_VS: Record<string, VsSide> = {
  'Generator':             { header: 'THE GENERATOR AURA NEEDS TO', items: ['Wait for external stimulus before moving', 'Respond authentically — not initiate from thought', 'Let energy be genuinely called, not forced'] },
  'Manifesting Generator': { header: 'THE MG AURA NEEDS TO',        items: ['Wait to respond, then inform others before acting', 'Follow the gut through multi-track paths', 'Let the right thing call — then move fast'] },
  'Projector':             { header: 'THE PROJECTOR AURA NEEDS TO', items: ['Wait for a specific, genuine invitation', 'Be recognised before offering guidance', 'Conserve energy until the right role calls'] },
  'Manifestor':            { header: 'THE MANIFESTOR AURA NEEDS TO',items: ['Inform those affected before initiating', 'Allow for resistance without abandoning the move', 'Act in closed energy without needing followers'] },
  'Reflector':             { header: 'THE REFLECTOR AURA NEEDS TO', items: ['Sample and observe before committing', 'Wait a full lunar cycle for major decisions', 'Reflect the environment — not absorb it'] },
}
