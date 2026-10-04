import { beforeEach, describe, expect, it, vi } from 'vitest';
const db = vi.hoisted(() => ({user:{findFirst:vi.fn()},clientRequest:{findFirst:vi.fn(),updateMany:vi.fn()},matter:{findFirst:vi.fn()},clientAccess:{upsert:vi.fn()},clientMatterAccess:{upsert:vi.fn()},clientAgreementApproval:{findMany:vi.fn()},clientDocumentRelease:{upsert:vi.fn()},activityLog:{create:vi.fn()},$transaction:vi.fn()}));
vi.mock('../../server/src/lib/prisma',()=>({prisma:db}));
vi.mock('../../server/src/services/client-portal.service',()=>({listClientMatters:vi.fn(),listClientMatterDocuments:vi.fn()}));
vi.mock('../../server/src/services/email.service',()=>({sendClientWorkspaceEmail:vi.fn()}));
vi.mock('../../server/src/services/client-approval.service',()=>({createClientDeliveryQuote:vi.fn()}));
vi.mock('../../server/src/services/delivery-payment.service',()=>({createRazorpayTestOrder:vi.fn(),verifyRazorpayTestPayment:vi.fn()}));
vi.mock('../../server/src/services/signature.service',()=>({getSignerDetails:vi.fn(),submitSignature:vi.fn(),declineSignature:vi.fn()}));
vi.mock('../../server/src/config/env',()=>({env:{JWT_ACCESS_SECRET:'test-secret',FRONTEND_URL:'https://example.test',ALLOWED_ORIGIN:'https://example.test'}}));
import {claimClientRequest} from '../../server/src/services/client-workspace.service';
describe('Request-specific Client connection',()=>{
  beforeEach(()=>{
    vi.resetAllMocks(); db.user.findFirst.mockResolvedValue({id:'actor',email:'client@example.test'});
    db.clientRequest.findFirst.mockResolvedValue({id:'request',requesterUserId:null,contactEmail:'client@example.test',claimExpiresAt:new Date(Date.now()+86400000),convertedMatterId:'matter',convertedClientId:'client',reviewedById:'partner',portalCanDecide:false,portalCanPay:false,serviceTitleSnapshot:'Agreement'});
    db.matter.findFirst.mockResolvedValue({id:'matter'});db.clientRequest.updateMany.mockResolvedValue({count:1});db.clientAgreementApproval.findMany.mockResolvedValue([]);
    db.$transaction.mockImplementation((fn:(tx:typeof db)=>unknown)=>fn(db));
  });
  it('creates only exact request Client and Matter grants with explicit authority',async()=>{
    expect(await claimClientRequest('a'.repeat(64),'actor','org')).toEqual({matterId:'matter'});
    expect(db.clientAccess.upsert).toHaveBeenCalledWith(expect.objectContaining({where:{userId_clientId:{userId:'actor',clientId:'client'}}}));
    expect(db.clientMatterAccess.upsert).toHaveBeenCalledWith(expect.objectContaining({create:expect.objectContaining({matterId:'matter',userId:'actor',canDecide:false,canPay:false})}));
    expect(db.clientRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({data:{requesterUserId:'actor',claimTokenHash:null,claimExpiresAt:null}}));
  });
  it('does not authorize through matching email without a valid capability',async()=>{
    db.clientRequest.findFirst.mockResolvedValue(null);
    await expect(claimClientRequest('a'.repeat(64),'actor','org')).rejects.toMatchObject({statusCode:410});
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it('rejects a valid capability used by another verified email',async()=>{
    db.user.findFirst.mockResolvedValue({id:'actor',email:'other@example.test'});
    await expect(claimClientRequest('a'.repeat(64),'actor','org')).rejects.toMatchObject({statusCode:403});
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it('explains when the current account email differs from the invitation recipient',async()=>{
    db.user.findFirst.mockResolvedValue({id:'actor',email:'other@example.test'});
    await expect(claimClientRequest('a'.repeat(64),'actor','org')).rejects.toMatchObject({statusCode:403,message:expect.stringContaining('different email address')});
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it('tells the Client to request a resend when the invitation has expired',async()=>{
    db.clientRequest.findFirst.mockResolvedValue({id:'request',contactEmail:'client@example.test',claimExpiresAt:new Date(Date.now()-1000)});
    await expect(claimClientRequest('a'.repeat(64),'actor','org')).rejects.toMatchObject({statusCode:410,message:expect.stringContaining('send a new connection invitation')});
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it('does not create grants when a simultaneous claim already consumed the link',async()=>{
    db.clientRequest.updateMany.mockResolvedValue({count:0});
    await expect(claimClientRequest('a'.repeat(64),'actor','org')).rejects.toMatchObject({statusCode:409});
    expect(db.clientAccess.upsert).not.toHaveBeenCalled();
  });
});
