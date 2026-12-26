// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createOwnerPrincipalAttestationVerifier, encodeOwnerPrincipalAttestationPart } from '../wlf-ai-os/owner-principal-attestation.mjs';
const ISSUER='wlf.synthetic.owner-authority',AUDIENCE='wlf-ai-os-owner-receipts',ACTION='ISSUE_OWNER_AUTHORIZATION_RECEIPT';
const NOW=new Date('2026-12-26T15:00:00.000Z');
const b64=value=>btoa(String.fromCharCode(...new Uint8Array(value))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
async function fixture(){
 const pair=await webcrypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
 const raw=await webcrypto.subtle.exportKey('raw',pair.publicKey),kid='synthetic-owner-key-1';
 const verifier=createOwnerPrincipalAttestationVerifier({trustedKeys:{[kid]:b64(raw)},issuer:ISSUER,audience:AUDIENCE,cryptoApi:webcrypto,clock:()=>new Date(NOW)});
 async function token(overrides={}){
  const payload={iss:ISSUER,sub:'synthetic-owner-a',aud:AUDIENCE,action:ACTION,jti:webcrypto.randomUUID(),iat:Math.floor(NOW.getTime()/1000)-1,exp:Math.floor(NOW.getTime()/1000)+120,...overrides};
  const h=encodeOwnerPrincipalAttestationPart({alg:'EdDSA',typ:'WLF-OWNER-ATTESTATION',kid});
  const p=encodeOwnerPrincipalAttestationPart(payload),input=h+'.'+p;
  const sig=await webcrypto.subtle.sign({name:'Ed25519'},pair.privateKey,new TextEncoder().encode(input));
  return input+'.'+b64(sig);
 }
 return {verifier,token};
}
test('verifica assinatura Ed25519 e retorna identidade/ação canônicas',async()=>{
 const f=await fixture(),t=await f.token(),r=await f.verifier.verify(t,{action:ACTION});
 assert.equal(r.status,'VERIFIED');assert.equal(r.principal,'synthetic-owner-a');assert.equal(r.action,ACTION);
 assert.match(r.attestationHash,/^[0-9a-f]{64}$/);assert.equal(r.verified,true);
});
test('recusa token adulterado e assinatura inválida',async()=>{
 const f=await fixture(),t=await f.token(),parts=t.split('.');
 parts[1]=encodeOwnerPrincipalAttestationPart({...JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(parts[1].length/4)*4,'=')),c=>c.charCodeAt(0))),sub:'forged-owner'});
 const r=await f.verifier.verify(parts.join('.'),{action:ACTION});assert.equal(r.reason,'owner_attestation_signature_invalid');
});
test('recusa emissor, audiência e ação divergentes',async()=>{
 const f=await fixture();
 for(const overrides of [{iss:'untrusted-issuer'},{aud:'other-audience'},{action:'REVOKE_PROVIDER'}]){
  const r=await f.verifier.verify(await f.token(overrides),{action:ACTION});assert.equal(r.status,'BLOCKED');
 }
});
test('recusa attestations expiradas, futuras ou com vida excessiva',async()=>{
 const f=await fixture(),now=Math.floor(NOW.getTime()/1000);
 for(const overrides of [{exp:now-1},{iat:now+20,exp:now+60},{iat:now-600,exp:now+60}]){
  const r=await f.verifier.verify(await f.token(overrides),{action:ACTION});assert.equal(r.status,'BLOCKED');
 }
});
test('recusa kid não confiável, claims malformadas e ação esperada ausente',async()=>{
 const f=await fixture(),t=await f.token(),parts=t.split('.');
 const h=encodeOwnerPrincipalAttestationPart({alg:'EdDSA',typ:'WLF-OWNER-ATTESTATION',kid:'unknown'});
 const r1=await f.verifier.verify(h+'.'+parts[1]+'.'+parts[2],{action:ACTION});
 const r2=await f.verifier.verify(t,{action:'ROTATE_PROVIDER_KEY'});
 assert.equal(r1.reason,'owner_attestation_key_untrusted');assert.equal(r2.reason,'owner_attestation_claims_invalid');
});
test('configuração não aceita trust store vazio ou validade fora dos limites',()=>{
 assert.throws(()=>createOwnerPrincipalAttestationVerifier({trustedKeys:{},issuer:ISSUER,audience:AUDIENCE}),/invalid_owner_attestation_verifier_config/);
 assert.throws(()=>createOwnerPrincipalAttestationVerifier({trustedKeys:{k:'AA'},issuer:ISSUER,audience:AUDIENCE,maxTtlSeconds:9999}),/invalid_owner_attestation_verifier_config/);
});
