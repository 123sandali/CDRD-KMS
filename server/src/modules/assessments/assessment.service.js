import { prisma } from '../../config/database.js';
import { attachmentSelect } from '../attachments/attachment.types.js';
import {
  getAssessmentQueueWhere,
  canAssessPublication
} from './assessment.policy.js';

export async function getQueue(user, { wingId, page, limit }) {
  const where = getAssessmentQueueWhere(user, wingId);

  const [publications, total] = await prisma.$transaction([
    prisma.publication.findMany({
      where,
      select: {
        id: true,
        title: true,
        year: true,
        submittedAt: true,
        status: true,
        owner: {
          select: {
            id: true,
            name: true
          }
        },
        wing: {
          select: {
            id: true,
            name: true
          }
        },
        category: {
          select: {
            name: true
          }
        },
        type: {
          select: {
            name: true
          }
        }
      },
      orderBy: [
        { submittedAt: 'asc' },
        { id: 'asc' }
      ],
      skip: (page - 1) * limit,
      take: limit
    }),

    prisma.publication.count({ where })
  ]);

  return {
    publications,
    total,
    page,
    totalPages: Math.ceil(total / limit)
  };
}
// Only show pending submissions the signed-in assessor is allowed to review.
export async function getReviewDetails(id, user) {
  const publication = await prisma.publication.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      abstract: true,
      year: true,
      status: true,
      ownerId: true,
      wingId: true,
      createdAt: true,
      submittedAt: true,
      assignedAssessorId: true,

      owner: {
        select: {
          id: true,
          name: true
        }
      },

      wing: {
        select: {
          id: true,
          name: true
        }
      },

      category: {
        select: {
          id: true,
          name: true
        }
      },

      type: {
        select: {
          id: true,
          name: true
        }
      },

      authors: {
        select: {
          id: true,
          name: true
        },
        orderBy: {
          id: 'asc'
        }
      },

      attachments: {
        where: {
          isSuperseded: false
        },
        select: {
          ...attachmentSelect,
          uploadedAt: true
        },
        orderBy: [
          { uploadedAt: 'asc' },
          { id: 'asc' }
        ]
      }
    }
  });

  if (
    !publication ||
    publication.status !== 'PENDING_REVIEW' ||
    !canAssessPublication(user, publication)
  ) {
    throw Object.assign(
      new Error('Submission not found'),
      { status: 404 }
    );
  }

  return publication;
}
// Reserve a pending submission for one assessor before they can record a decision.
export async function claim(id, user) {
  return prisma.$transaction(async tx => {
    const publication = await tx.publication.findUnique({
      where: { id }
    });

    if (
      !publication ||
      !canAssessPublication(user, publication)
    ) {
      throw Object.assign(
        new Error('Submission not found'),
        { status: 404 }
      );
    }

    // Claim in one write so two assessors cannot take the same submission.
    const result = await tx.publication.updateMany({
      where: {
        id,
        status: 'PENDING_REVIEW',
        assignedAssessorId: null
      },
      data: {
        assignedAssessorId: user.id,
        assignedAt: new Date()
      }
    });

    if (result.count !== 1) {
      throw Object.assign(
        new Error('This submission is already claimed or no longer pending review.'),
        { status: 409 }
      );
    }

    await tx.auditEvent.create({
      data: {
        userId: user.id,
        action: 'PUBLICATION_CLAIMED',
        details: { publicationId: id }
      }
    });

    return { assignedAssessorId: user.id };
  });
}
// Save the decision, status change, and audit entry together.
export async function recordDecision(id, user, { decision, comment }) {
  
  return prisma.$transaction(async tx => {
    const publication = await tx.publication.findUnique({
      where: { id }
    });

    if (!publication || !canAssessPublication(user, publication)) {
      throw Object.assign(
        new Error('Submission not found'),
        { status: 404 }
      );
    }
    let nextStatus = {
      APPROVE: 'APPROVED',
      REQUEST_CHANGES: 'CHANGES_REQUESTED',
      REJECT: 'REJECTED'
    }[decision];

    // Approval publishes immediately only when an admin has disabled manual release.
    if (decision === 'APPROVE') {
      const setting = await tx.setting.findUnique({
        where: { key: 'requireReleaseAuthorization' }
      });

      if (setting?.value === false) {
        nextStatus = 'PUBLISHED';
      }
    }
    const result = await tx.publication.updateMany({
      where: {
        id,
        status: 'PENDING_REVIEW',
        assignedAssessorId: user.id
      },
      data: {
        status: nextStatus,
        ...(nextStatus === 'PUBLISHED' && { publishedAt: new Date() }),
        // Clear the assignment so the revised submission can be claimed again.
        ...(decision === 'REQUEST_CHANGES' && {
          assignedAssessorId: null,
          assignedAt: null
        })
      }
    });

    if (result.count !== 1) {
      throw Object.assign(
        new Error('The submission must be pending review and assigned to you.'),
        { status: 409 }
      );
    }

    await tx.assessment.create({
      data: {
        publicationId: id,
        assessorId: user.id,
        decision,
        comment: comment || null
      }
    });

    await tx.statusEvent.create({
      data: {
        publicationId: id,
        fromStatus: 'PENDING_REVIEW',
        toStatus: nextStatus,
        changedById: user.id
      }
    });

    await tx.auditEvent.create({
      data: {
        userId: user.id,
        action: 'ASSESSMENT_RECORDED',
        details: {
          publicationId: id,
          decision
        }
      }
    });

    return { status: nextStatus };
  });
}
