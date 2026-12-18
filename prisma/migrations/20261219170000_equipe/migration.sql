-- Equipe (plano Agência): papéis novos, acesso por empresa e convites.
ALTER TYPE "Role" RENAME VALUE 'MEMBER' TO 'EDITOR';
ALTER TYPE "Role" ADD VALUE 'VIEWER';

ALTER TABLE "Membership" ADD COLUMN "allCompanies" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "MembershipCompany" (
    "membershipId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    CONSTRAINT "MembershipCompany_pkey" PRIMARY KEY ("membershipId","companyId")
);
CREATE INDEX "MembershipCompany_companyId_idx" ON "MembershipCompany"("companyId");
ALTER TABLE "MembershipCompany" ADD CONSTRAINT "MembershipCompany_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MembershipCompany" ADD CONSTRAINT "MembershipCompany_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'EDITOR',
    "allCompanies" BOOLEAN NOT NULL DEFAULT true,
    "companyIds" TEXT[],
    "tokenHash" TEXT NOT NULL,
    "invitedById" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Invitation_tokenHash_key" ON "Invitation"("tokenHash");
CREATE INDEX "Invitation_workspaceId_idx" ON "Invitation"("workspaceId");
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
