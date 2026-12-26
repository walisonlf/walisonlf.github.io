import { webcrypto } from 'node:crypto';
import { createOwnerPrincipalAttestationVerifier, encodeOwnerPrincipalAttestationPart } from '../../wlf-ai-os/owner-principal-attestation.mjs';
const ISSUER='wlf.synthetic.owner-authority',AUDIENCE='wlf-ai-os-owner-receipts',KID='synthetic-owner-key-1';
const b64=value=>btoa(String.fromCharCode(...new Uint8Array(value))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
export async function createSyntheticOwnerAttestationFixture({clock=()=>new Date('2026-12-26T14:00:00.000Z')}={}){
 const pair=await webcrypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
 const raw=await webcrypto.subtle.exportKey('raw',pair.publicKey);
 const verifier=createOwnerPrincipalAttestationVerifier({trustedKeys:{[KID]:b64(raw)},issuer:ISSUER,audience:AUDIENCE,cryptoApi:webcrypto,clock});
 async function attest(principal,action){
  const now=clock(),seconds=Math.floor(now.getTime()/1000);
  const header=encodeOwnerPrincipalAttestationPart({alg:'EdDSA',typ:'WLF-OWNER-ATTESTATION',kid:KID});
  const payload=encodeOwnerPrincipalAttestationPart({iss:ISSUER,sub:principal,aud:AUDIENCE,action,jti:webcrypto.randomUUID(),iat:seconds-1,exp:seconds+120});
  const input=header+'.'+payload,signature=await webcrypto.subtle.sign({name:'Ed25519'},pair.privateKey,new TextEncoder().encode(input));
  return input+'.'+b64(signature);
 }
 return Object.freeze({verifier,attest});
}
