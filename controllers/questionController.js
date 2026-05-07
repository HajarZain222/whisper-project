import { Question } from '../models/Question.js';
import { User } from '../models/User.js';
import { HttpError } from '../middleware/errorHandler.js';

export async function sendQuestion(req, res, next) {
  // TODO:
  // Hint: find recipient by :username. 404 if missing, 403 if acceptingQuestions === false.
  // Create Question { recipient: recipient._id, body }. Respond 201 WITHOUT recipient field
  // (anonymous send — do not leak sender OR recipient id in the echo).
  // See: docs/API.md "POST /api/users/:username/questions", tester/tests/send-question.test.js
  const recipient = await User.findOne({ username: req.params.username });
  if (!recipient) throw new HttpError(404, 'User not found');
  if (!recipient.acceptingQuestions) throw new HttpError(403, 'User is not accepting questions');

  const question = await Question.create({
    recipient: recipient._id,
    body: req.body.body,
  });

  const data = question.toJSON();
  delete data.recipient;

  res.status(201).json(data);
}

export async function listInbox(req, res, next) {
  // TODO:
  // Hint: filter { recipient: req.user._id }. Optional ?status=pending|answered|ignored (else 400).
  // Pagination: page (default 1, min 1), limit (default 20, min 1, max 50).
  // Sort createdAt desc. Envelope: { data, page, limit, total, totalPages }.
  // See: docs/API.md "GET /api/questions/inbox", tester/tests/inbox.test.js
  const filter = { recipient: req.user._id };
  const { status } = req.query;

  if (status) {
    if (!['pending', 'answered', 'ignored'].includes(status)) {
      throw new HttpError(400, 'Invalid status');
    }
    filter.status = status;
  }

  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    Question.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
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

async function getOwnedQuestion(id, userId) {
  // TODO:
  // Hint: load by id -> 404 if missing -> 403 if recipient !== userId.
  // Compare as strings (ObjectId). Returns the question doc.
  const question = await Question.findById(id).catch(() => null);
  if (!question) throw new HttpError(404, 'Question not found');
  if (String(question.recipient) !== String(userId)) throw new HttpError(403, 'Forbidden');
  return question;
}

export async function answerQuestion(req, res, next) {
  // TODO:
  // Hint: use getOwnedQuestion for 404/403. Set answer, answeredAt=now, status='answered'.
  // If body has visibility, apply it. Save + return the question.
  // See: docs/API.md "POST /api/questions/:id/answer", tester/tests/answer.test.js
  const question = await getOwnedQuestion(req.params.id, req.user._id);

  question.answer = req.body.answer;
  question.answeredAt = new Date();
  question.status = 'answered';
  if (req.body.visibility) question.visibility = req.body.visibility;

  await question.save();
  res.json(question);
}

export async function updateQuestion(req, res, next) {
  // TODO:
  // Hint: ownership check. Accept any of answer / status / visibility. If answer provided,
  // also set answeredAt + status='answered'. Save + return.
  // See: docs/API.md "PATCH /api/questions/:id", tester/tests/answer.test.js
  const question = await getOwnedQuestion(req.params.id, req.user._id);

  if (req.body.answer !== undefined) {
    question.answer = req.body.answer;
    question.answeredAt = new Date();
    question.status = 'answered';
  }
  if (req.body.status !== undefined) question.status = req.body.status;
  if (req.body.visibility !== undefined) question.visibility = req.body.visibility;

  await question.save();
  res.json(question);
}

export async function removeQuestion(req, res, next) {
  // TODO:
  // Hint: ownership check, deleteOne, 204 no content.
  // See: docs/API.md "DELETE /api/questions/:id", tester/tests/answer.test.js
  const question = await getOwnedQuestion(req.params.id, req.user._id);
  await question.deleteOne();
  res.status(204).end();
}

export async function listPublicFeed(req, res, next) {
  // TODO:
  // Hint: find user by :username (404 if missing). Filter questions:
  //   recipient=user._id, status='answered', visibility='public'.
  // Exclude recipient field from response. Sort answeredAt desc. Same pagination envelope as inbox.
  // See: docs/API.md "GET /api/users/:username/questions", tester/tests/public-feed.test.js
  const user = await User.findOne({ username: req.params.username });
  if (!user) throw new HttpError(404, 'User not found');

  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;
  const filter = {
    recipient: user._id,
    status: 'answered',
    visibility: 'public',
  };

  const [questions, total] = await Promise.all([
    Question.find(filter)
      .select('-recipient')
      .sort({ answeredAt: -1 })
      .skip(skip)
      .limit(limit),
    Question.countDocuments(filter),
  ]);

  const data = questions.map((question) => question.toJSON());

  res.json({
    data,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
}
