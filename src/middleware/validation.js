const Joi = require("joi");

// Validation schemas
const pollSchema = Joi.object({
  question: Joi.string().trim().min(5).max(500).required(),
  options: Joi.array()
    .items(Joi.string().trim().min(1).max(100))
    .min(2)
    .max(6)
    .required(),
  timeLimit: Joi.number().integer().min(10).max(300).default(60),
});

const studentSchema = Joi.object({
  name: Joi.string().trim().min(2).max(50).required(),
  socketId: Joi.string().required(),
});

const answerSchema = Joi.object({
  pollId: Joi.string().required(),
  optionIndex: Joi.number().integer().min(0).required(),
  studentId: Joi.string().required(),
});

// Middleware functions
const validatePoll = (req, res, next) => {
  const { error, value } = pollSchema.validate(req.body);

  if (error) {
    return res.status(400).json({
      error: "Validation failed",
      details: error.details[0].message,
    });
  }

  req.body = value;
  next();
};

const validateStudent = (req, res, next) => {
  const { error, value } = studentSchema.validate(req.body);

  if (error) {
    return res.status(400).json({
      error: "Validation failed",
      details: error.details[0].message,
    });
  }

  req.body = value;
  next();
};

const validateAnswer = (req, res, next) => {
  const { error, value } = answerSchema.validate(req.body);

  if (error) {
    return res.status(400).json({
      error: "Validation failed",
      details: error.details[0].message,
    });
  }

  req.body = value;
  next();
};

module.exports = {
  validatePoll,
  validateStudent,
  validateAnswer,
};
