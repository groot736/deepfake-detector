from pathlib import Path
import argparse

import tensorflow as tf

from ml.deepfake_cnn import build_deepfake_cnn


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Train and evaluate deepfake CNN on a real image dataset"
    )
    parser.add_argument(
        "--dataset-dir",
        type=str,
        required=True,
        help="Path to dataset root containing class folders (e.g., real/ and fake/)",
    )
    parser.add_argument("--epochs", type=int, default=12, help="Number of training epochs")
    parser.add_argument("--batch-size", type=int, default=16, help="Batch size")
    return parser.parse_args()


def load_datasets(
    dataset_dir: Path,
    batch_size: int,
    image_size: tuple[int, int] = (224, 224),
    seed: int = 42,
) -> tuple[tf.data.Dataset, tf.data.Dataset, tf.data.Dataset, list[str]]:
    # Step 1: Load dataset from directory and split into train/test (80/20).
    train_ds = tf.keras.utils.image_dataset_from_directory(
        dataset_dir,
        labels="inferred",
        label_mode="binary",
        image_size=image_size,
        batch_size=batch_size,
        validation_split=0.2,
        subset="training",
        seed=seed,
        shuffle=True,
    )
    test_ds = tf.keras.utils.image_dataset_from_directory(
        dataset_dir,
        labels="inferred",
        label_mode="binary",
        image_size=image_size,
        batch_size=batch_size,
        validation_split=0.2,
        subset="validation",
        seed=seed,
        shuffle=True,
    )

    class_names = list(train_ds.class_names)

    # Step 2: Create a validation split from training data for stable training.
    train_batches = tf.data.experimental.cardinality(train_ds).numpy()
    val_batches = max(1, int(0.2 * train_batches))
    val_ds = train_ds.take(val_batches)
    train_ds = train_ds.skip(val_batches)

    # Step 3: Preprocess images (normalize pixel values to [0, 1]).
    def normalize(images: tf.Tensor, labels: tf.Tensor) -> tuple[tf.Tensor, tf.Tensor]:
        images = tf.cast(images, tf.float32) / 255.0
        return images, labels

    train_ds = train_ds.map(normalize, num_parallel_calls=tf.data.AUTOTUNE)
    val_ds = val_ds.map(normalize, num_parallel_calls=tf.data.AUTOTUNE)
    test_ds = test_ds.map(normalize, num_parallel_calls=tf.data.AUTOTUNE)

    # Step 4: Improve input performance.
    train_ds = train_ds.prefetch(tf.data.AUTOTUNE)
    val_ds = val_ds.prefetch(tf.data.AUTOTUNE)
    test_ds = test_ds.prefetch(tf.data.AUTOTUNE)
    return train_ds, val_ds, test_ds, class_names


def train_model(
    model: tf.keras.Model,
    train_ds: tf.data.Dataset,
    val_ds: tf.data.Dataset,
    epochs: int,
) -> tf.keras.callbacks.History:
    # Step 5: Configure callbacks for proper training.
    callbacks = [
        tf.keras.callbacks.EarlyStopping(monitor="val_loss", patience=4, restore_best_weights=True),
        tf.keras.callbacks.ReduceLROnPlateau(monitor="val_loss", factor=0.5, patience=2),
        tf.keras.callbacks.ModelCheckpoint(
            filepath="artifacts/best_deepfake_cnn.keras",
            monitor="val_loss",
            save_best_only=True,
        ),
    ]

    # Step 6: Train the model.
    history = model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=epochs,
        callbacks=callbacks,
        verbose=1,
    )
    return history


def evaluate_model(model: tf.keras.Model, test_ds: tf.data.Dataset) -> dict[str, float]:
    # Step 7: Evaluate on test split.
    metric_values = model.evaluate(test_ds, return_dict=True, verbose=0)
    return {name: float(value) for name, value in metric_values.items()}


def main() -> None:
    # Step 0: Parse input args and set reproducibility seed.
    args = parse_args()
    tf.random.set_seed(42)

    dataset_dir = Path(args.dataset_dir)
    if not dataset_dir.exists():
        raise FileNotFoundError(f"Dataset directory not found: {dataset_dir}")

    output_dir = Path("artifacts")
    output_dir.mkdir(exist_ok=True)

    # Step 1-4: Load, split, and preprocess dataset.
    train_ds, val_ds, test_ds, class_names = load_datasets(
        dataset_dir=dataset_dir,
        batch_size=args.batch_size,
        image_size=(224, 224),
    )
    print(f"Detected classes: {class_names}")
    print("Expected labels: real vs fake")

    # Step 5: Build CNN architecture.
    model = build_deepfake_cnn(input_shape=(224, 224, 3))
    model.summary()

    # Step 6: Train model properly on real dataset.
    print("\nStarting training on real dataset...\n")
    train_model(model, train_ds, val_ds, epochs=args.epochs)

    # Step 7: Evaluate trained model.
    print("\nEvaluating model...\n")
    eval_metrics = evaluate_model(model, test_ds)
    for key, value in eval_metrics.items():
        print(f"{key}: {value:.4f}")

    # Step 8: Save final trained model.
    model_path = output_dir / "deepfake_cnn_real_dataset.keras"
    model.save(model_path)
    print(f"\nModel saved to: {model_path}")


if __name__ == "__main__":
    main()
