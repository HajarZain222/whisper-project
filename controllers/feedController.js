import { Question } from '../models/Question.js';
import { User } from '../models/User.js';

export async function listGlobalFeed(req, res, next) {
  // TODO:
  // Hint: filter status='answered', visibility='public'.
  // Optional ?tag=xxx: first find user ids with that tag (User.find({tags: xxx}).distinct('_id')),
  //   then add recipient: { $in: ids } to the filter. If no users match, return empty page.
  // Populate recipient with: username displayName avatarUrl tags.
  // Sort answeredAt desc. Pagination envelope { data, page, limit, total, totalPages }.
  // See: docs/API.md "GET /api/feed", tester/tests/global-feed.test.js
  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;
  const filter = { status: 'answered', visibility: 'public' };

  if (req.query.tag) {
    const ids = await User.find({ tags: req.query.tag }).distinct('_id');
    if (ids.length === 0) {
      res.json({
        data: [],
        page,
        limit,
        total: 0,
        totalPages: 0,
      });
      return;
    }
    filter.recipient = { $in: ids };
  }

  const [data, total] = await Promise.all([
    Question.find(filter)
      .populate('recipient', 'username displayName avatarUrl tags')
      .sort({ answeredAt: -1 })
      .skip(skip)
      .limit(limit),
    Question.countDocuments(filter),
  ]);

  res.json({
    data,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
}
