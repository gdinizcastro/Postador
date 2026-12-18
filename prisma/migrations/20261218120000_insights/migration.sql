-- Insights: id do post na rede, métricas por publicação e foto diária das contas
ALTER TABLE "SocialAccount" ADD COLUMN "insightsAt" TIMESTAMP(3), ADD COLUMN "insightsError" TEXT;
ALTER TABLE "PostTarget" ADD COLUMN "externalPostId" TEXT;

CREATE TABLE "PostMetric" (
    "postTargetId" TEXT NOT NULL,
    "views" INTEGER,
    "reach" INTEGER,
    "likes" INTEGER,
    "comments" INTEGER,
    "shares" INTEGER,
    "saves" INTEGER,
    "clicks" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PostMetric_pkey" PRIMARY KEY ("postTargetId")
);

CREATE TABLE "AccountMetric" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "followers" INTEGER,
    "views" INTEGER,
    "reach" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccountMetric_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AccountMetric_socialAccountId_date_key" ON "AccountMetric"("socialAccountId", "date");

ALTER TABLE "PostMetric" ADD CONSTRAINT "PostMetric_postTargetId_fkey" FOREIGN KEY ("postTargetId") REFERENCES "PostTarget"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AccountMetric" ADD CONSTRAINT "AccountMetric_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
