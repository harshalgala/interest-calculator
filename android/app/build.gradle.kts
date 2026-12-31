import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
}

// Written by you, never committed: see "Publish it" in docs/ANDROID.md.
val signing = rootProject.file("keystore.properties").takeIf { it.exists() }
    ?.let { file -> Properties().apply { file.inputStream().use(::load) } }

android {
    namespace = "io.github.harshalgala.interestcalculator"
    compileSdk = 37

    defaultConfig {
        applicationId = "io.github.harshalgala.interestcalculator" // can't change once published
        minSdk = 26
        targetSdk = 37
        versionCode = 4 // raise by 1 for every release
        versionName = "1.2.0"
    }

    // The web app itself, straight from its folder: there is only one copy of it.
    sourceSets["main"].assets.srcDir("../../web/public")

    signingConfigs {
        if (signing != null) {
            create("release") {
                storeFile = rootProject.file(signing.getProperty("storeFile"))
                storePassword = signing.getProperty("storePassword")
                keyAlias = signing.getProperty("keyAlias")
                keyPassword = signing.getProperty("keyPassword")
            }
        }
    }
    buildTypes {
        debug {
            applicationIdSuffix = ".debug" // can sit beside the released app
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("release")
        }
    }
    buildFeatures {
        buildConfig = true
    }
    lint {
        warningsAsErrors = true
        // New library versions come out all the time; that must not fail an unrelated change.
        disable += setOf("GradleDependency", "NewerVersionAvailable", "AndroidGradlePluginVersion")
    }
}

dependencies {
    implementation(libs.androidx.activity)
    implementation(libs.androidx.core)
    implementation(libs.androidx.webkit)
}
