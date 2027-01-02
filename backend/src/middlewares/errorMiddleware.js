const notFound = (req, res, next) => {
  res.status(404);
  next(new Error("Route not found"));
};

const errorHandler = (err, req, res, next) => {
  // wrong input, such as a broken id, is not a server error
  const isBadInput = err.name === "CastError" || err.name === "ValidationError";
  const statusCode =
    err.status || (res.statusCode !== 200 ? res.statusCode : isBadInput ? 400 : 500);

  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
};

module.exports = { notFound, errorHandler };
