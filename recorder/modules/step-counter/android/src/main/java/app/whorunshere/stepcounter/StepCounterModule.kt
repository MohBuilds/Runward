package app.whorunshere.stepcounter

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The phone's own step counter: a running total since the last restart, kept by the hardware.
 * The listener stays registered while the recording's foreground service keeps this process alive.
 */
class StepCounterModule : Module() {
  private var listening = false
  @Volatile private var total: Double? = null

  private val listener = object : SensorEventListener {
    override fun onSensorChanged(event: SensorEvent) { total = event.values[0].toDouble() }
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
  }

  private val sensors get() = appContext.reactContext?.getSystemService(Context.SENSOR_SERVICE) as? SensorManager

  override fun definition() = ModuleDefinition {
    Name("StepCounter")

    // False when the phone has no step counter. Safe to call again while already listening.
    Function("start") {
      if (!listening) {
        val manager = sensors
        val sensor = manager?.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
        if (sensor != null) listening = manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL)
      }
      listening
    }

    // The latest total, or null before the first step.
    Function("read") {
      if (listening) sensors?.flush(listener)
      total
    }

    Function("stop") {
      sensors?.unregisterListener(listener)
      listening = false
      total = null
    }
  }
}
